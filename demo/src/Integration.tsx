import { ArrowUpRight } from 'lucide-react'
import { CodeBlock } from './CodeBlock'

const repository = 'https://github.com/Westerbay/Feedbacks-React-Tool'
export const npmPackageUrl = 'https://www.npmjs.com/package/@westerbay/react-feedback'
export const guideUrl = repository + '#integration'
export { repository }

const example = `import { useState } from 'react'
import {
  FeedbackWidget,
  type Feedback,
  type FeedbackDraft,
} from '@westerbay/react-feedback'
import '@westerbay/react-feedback/style.css'

export function PreviewFeedback() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])

  const handleSubmit = ({ message, pageKey, target }: FeedbackDraft) => {
    const feedback: Feedback = { id: crypto.randomUUID(), message, pageKey, target }
    setFeedbacks((current) => [...current, feedback])
  }

  return (
    <FeedbackWidget
      enabled
      feedbacks={feedbacks}
      onSubmit={handleSubmit}
    />
  )
}`

export function Integration() {
  return (
    <section className="integration" id="integration" aria-labelledby="integration-title">
      <div className="wrap integration-grid">
        <div>
          <h2 id="integration-title">React integration</h2>
          <p>Mount the widget near the root of your React app. This example keeps feedback in React state for the session.</p>
          <a className="guide-link" href={guideUrl}>Read the integration guide <ArrowUpRight size={17} /></a>
        </div>
        <div className="code-sample">
          <div className="code-title">App.tsx</div>
          <CodeBlock language="tsx" label="React integration example">{example}</CodeBlock>
          <p>To persist feedback, send the draft to your API from <code>handleSubmit</code>. Enable <code>captureScreenshot</code> to also receive a PNG when available.</p>
        </div>
      </div>
    </section>
  )
}
