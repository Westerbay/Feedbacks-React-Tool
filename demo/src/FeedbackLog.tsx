import { useEffect, useState } from 'react'
import { MessageSquare } from 'lucide-react'
import type { Feedback } from '@westerbay/react-feedback'

export type DemoFeedback = Feedback & { screenshot?: Blob }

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
      <img src={url} alt="Zone commentée, cible encadrée en bleu" />
      Télécharger la capture
    </a>
  )
}

export function FeedbackLog({ feedbacks }: { feedbacks: readonly DemoFeedback[] }) {
  return (
    <section className="feedback-log" aria-labelledby="feedback-title" data-feedback-redact>
      <header className="log-heading">
        <h3 id="feedback-title">Vos retours</h3>
        <span aria-live="polite">{feedbacks.length} {feedbacks.length === 1 ? 'commentaire' : 'commentaires'}</span>
      </header>
      {feedbacks.length === 0 ? (
        <div className="empty-log">
          <MessageSquare size={20} aria-hidden="true" />
          <p>Vos commentaires et leurs captures apparaîtront ici après l’envoi.</p>
        </div>
      ) : (
        <ul className="feedback-list">
          {feedbacks.map(({ id, message, screenshot }) => (
            <li key={id}>
              <p>{message}</p>
              {screenshot ? <Capture screenshot={screenshot} /> : <small>Aucune capture pour ce retour.</small>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
