import { ArrowUpRight } from 'lucide-react'
import { CodeBlock } from './CodeBlock'

const repository = 'https://github.com/Westerbay/Feedbacks-React-Tool'
export const guideUrl = repository + '#integration'
export { repository }

const example = `import { FeedbackWidget }
  from '@westerbay/react-feedback'
import '@westerbay/react-feedback/style.css'

<FeedbackWidget
  enabled={isPreview}
  feedbacks={feedbacks}
  captureScreenshot
  onSubmit={saveFeedback}
/>`

export function Integration() {
  return (
    <section className="integration" id="integration" aria-labelledby="integration-title">
      <div className="wrap integration-grid">
        <div>
          <h2 id="integration-title">React integration</h2>
          <p>Mount the widget at the root of your React app. Pass it the feedback to display and the function that saves it.</p>
          <a className="guide-link" href={guideUrl}>Read the integration guide <ArrowUpRight size={17} /></a>
        </div>
        <div className="code-sample">
          <div className="code-title">App.tsx</div>
          <CodeBlock language="tsx" label="React integration example">{example}</CodeBlock>
          <p><code>saveFeedback(draft, screenshot?)</code> receives the message, page, target, and coordinates in <code>draft</code>, along with a PNG when a screenshot is available.</p>
        </div>
      </div>
    </section>
  )
}
