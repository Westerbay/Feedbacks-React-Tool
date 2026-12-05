# React Feedback — visual feedback widget for React

`@westerbay/react-feedback` adds comments directly to elements in React 18 and 19 apps. During QA or staging review, testers can select an element, leave feedback, and reopen it from a marker on the page. The widget can also attach a screenshot of the selected area.

The widget runs entirely in the browser. Keep feedback in React state for a quick trial, or use `onSubmit` to save comments through your own API and pass the saved comments back through `feedbacks`. Your app controls when the widget appears and manages storage and access.

## Try the live demo

Open the [GitHub Pages demo](https://westerbay.github.io/Feedbacks-React-Tool/), click **Select an element**, and leave a comment on the **Try the form** link. Open the marker to read, edit, or delete your comment. **Your feedback** shows the target, its coordinates, and the downloadable PNG. You can also annotate the image viewer, the test form, and its summary dialog. Feedback and screenshots stay in the tab until you reload.

![Example screenshot from the GitHub Pages demo with the form link outlined in blue](https://raw.githubusercontent.com/Westerbay/Feedbacks-React-Tool/main/demo/src/media/example-screenshot.png)

## Install

Once the package is available on npm, install it in your React app.

```sh
npm install @westerbay/react-feedback
```

To build a local archive, run these commands from a clone of this repository with Node.js 24 and npm.

```sh
npm ci
npm pack
```

Install the generated archive in your React app.

```sh
npm install /path/to/westerbay-react-feedback-0.1.0.tgz
```

The ESM package includes the component, TypeScript types, and a stylesheet. It uses React and React DOM from the host application.

## Integration

Mount the component once at the root and import the stylesheet. This example keeps feedback in memory for the session.

```tsx
'use client'

import { useState } from 'react'
import { FeedbackWidget, type Feedback } from '@westerbay/react-feedback'
import '@westerbay/react-feedback/style.css'

export function PreviewFeedback({ enabled, pageKey }: { enabled: boolean; pageKey?: string }) {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])

  return (
    <FeedbackWidget
      enabled={enabled}
      pageKey={pageKey}
      feedbacks={feedbacks}
      onSubmit={({ message, pageKey, target }) => {
        const feedback = { id: crypto.randomUUID(), message, pageKey, target }
        setFeedbacks((current) => [...current, feedback])
      }}
    />
  )
}
```

- **`enabled`** controls visibility. Pass a boolean from your environment configuration, such as `import.meta.env.DEV` in Vite. Disabling the widget removes the launcher and its subscriptions.
- **`feedbacks`** holds the comments to display. Pass a new array when a comment is added, edited, or deleted. Comments on the same element share a marker.
- **`onSubmit(draft)`** receives `message`, `pageKey`, `target`, and `bounds`. The widget measures the bounds in CSS pixels relative to the viewport when the user selects the element. The callback can return a promise. The widget waits for it and keeps the draft if it rejects. If you use `fetch`, check `response.ok` and throw if the server rejects the request.
- **`pageKey`** defaults to `location.pathname`. If your router changes views without unmounting the widget, pass the router's page key. Changing it closes the previous session. The host app retains each view's comments.

### Use your own backend

Load comments from your API and pass them through `feedbacks`. In `onSubmit`, return or await the request that creates the comment. Add the comment and its server-assigned ID to the list, or refetch the query that supplies `feedbacks`. The marker appears when the prop updates. The host app handles network requests and persistence.

Provide `onEdit(id, message)` or `onDelete(id)` to enable **Edit** or **Delete**. The widget waits for the callback and keeps the draft or confirmation open if the promise rejects. Changes appear when your app updates `feedbacks`. Use `canEdit(feedback)` and `canDelete(feedback)` to control which comments offer each action. By default, a supplied callback enables its action for every comment. Enforce permissions on every request in your backend.

### Attach an automatic screenshot

Pass `captureScreenshot` to capture the area when the user selects an element. The widget outlines the element in blue and passes a PNG `Blob` as the second argument to `onSubmit(draft, screenshot?)`. The draft's JSON shape stays the same. Attach the PNG with `FormData` or upload it separately.

The screenshot includes the element's parent by default. Transparent areas in the PNG show surrounding CSS backgrounds, including gradients and background images. Within a section, a `fixed` background layer follows the viewport and a `scroll` layer follows the section. Images on other origins need CORS permission. Use `data-feedback-capture` to choose a context container. If the container spans the page or includes private media such as a canvas, video, or iframe, the widget tries to capture only the target. It masks form fields and areas marked with `data-feedback-redact` and skips capture areas inside form fields or editable content. If capture fails or times out, the widget submits the comment on its own.

## Choose a stable target

```tsx
<button data-feedback-id="checkout.pay" onClick={pay}>
  Pay
</button>
```

In feedback mode, clicking an icon inside this button selects the button without calling `pay`. Use a page-unique key that stays stable across renders. For a list row, derive it from the row's application ID. The widget can also locate a target by its unique HTML `id` or fall back to its DOM position. Reordering identical siblings can make the position-based fallback inaccurate.

Open the launcher to select an element with a mouse or touch. On the keyboard, use Up and Down to browse, Enter to select, Tab to reach markers, and Escape to close. In the comment field, Enter submits and Shift+Enter inserts a newline. Add any submission confirmation in your `onSubmit` callback.

Markers follow visible elements. The widget supports the main document and standard CSS overlays. Native modal dialogs, fullscreen, and content inside iframes or shadow roots are outside the current scope.

## Develop the demo

Run `npm run demo:build` and `npm run demo:preview` to preview the public build locally under `/Feedbacks-React-Tool/`. Install Chromium with `npx playwright install chromium`, then run `npm run test:demo` to exercise the demo.

GitHub Actions builds and tests the demo on pull requests targeting `main`. Updates to `main` deploy the build after those checks pass.

## Verify the package

```sh
npm ci
npm run demo
```

Open the local address printed in the terminal. Turn on feedback mode, select **Pay**, and submit a comment. Check that the **Received screenshots** section shows the outlined button and that the simulated payment count stays at zero. Open the marker, press Escape, then click the button normally. The demo keeps data in memory. Press Ctrl+C to stop it.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:packed
```

GitHub Actions tests the archive in an independent app with React 18 and 19. The local checks use the same commands. The package is MIT licensed.
