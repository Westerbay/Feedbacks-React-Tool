import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { CodeBlock } from './CodeBlock'
import type { Feedback, FeedbackDraft } from '@westerbay/react-feedback'
import example from './media/example-screenshot.png'
import poster from './media/annotation-demo-poster.webp'
import recording from './media/annotation-demo.mp4'

export type DemoFeedback = Feedback & Pick<FeedbackDraft, 'bounds'> & { screenshot?: Blob }

function Capture({ screenshot }: { screenshot: Blob }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const objectUrl = URL.createObjectURL(screenshot)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [screenshot])
  if (!url) return null
  return (
    <a className="capture-link" href={url} download="capture-feedback.png">
      <img src={url} alt="Commented area with the target outlined in blue" />
      <span><Download size={15} /> Download screenshot</span>
    </a>
  )
}

export function FeedbackLog({ feedbacks }: { feedbacks: readonly DemoFeedback[] }) {
  return (
    <section id="feedback" className="notes" aria-labelledby="feedback-title">
      <div className="wrap notes-grid">
        <div className="notes-intro">
          <h2 id="feedback-title">Your feedback</h2>
          <p>Press <kbd>Enter</kbd> to send the comment. Open its marker to read, edit, or delete it.</p>
          <p className="local-note">In this demo, feedback and screenshots stay in this tab until you reload.</p>
          <span className="count" aria-live="polite">{feedbacks.length} {feedbacks.length === 1 ? 'comment' : 'comments'}</span>
        </div>
        {feedbacks.length === 0 ? (
          <figure className="example-figure">
            <video controls playsInline muted preload="none" poster={poster} width="1024" height="604"
              aria-label="Selecting a link in the image viewer and submitting a comment"
              src={recording} />
            <figcaption>Example feedback on the form link. <a href={example} download="example-feedback.png">Download the example PNG <Download size={14} /></a></figcaption>
          </figure>
        ) : (
          <ul className="feedback-list" data-feedback-redact>{feedbacks.map(({ id, message, screenshot, target, bounds, pageKey }) => (
            <li key={id}>
              <p>{message}</p>
              {screenshot && <Capture screenshot={screenshot} />}
              <details>
                <summary>Feedback data</summary>
                <CodeBlock language="json" label="Feedback JSON">
                  {JSON.stringify({ message, pageKey, target, bounds }, null, 2)}
                </CodeBlock>
              </details>
            </li>
          ))}</ul>
        )}
      </div>
    </section>
  )
}
