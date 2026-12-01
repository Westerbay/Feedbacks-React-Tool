import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import type { Feedback, FeedbackDraft } from '@westerbay/react-feedback'
import example from './media/exemple-capture.png'
import poster from './media/exemple-video.webp'
import recording from './media/annoter.mp4'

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
      <img src={url} alt="Zone commentée, cible encadrée en bleu" />
      <span><Download size={15} /> Télécharger la capture</span>
    </a>
  )
}

export function FeedbackLog({ feedbacks }: { feedbacks: readonly DemoFeedback[] }) {
  return (
    <section id="retours" className="notes" aria-labelledby="feedback-title" data-feedback-redact>
      <div className="wrap notes-grid">
        <div className="notes-intro">
          <h2 id="feedback-title">Vos retours.</h2>
          <p>Ouvrez la bulle en bas à droite, choisissez un élément et écrivez. <kbd>Entrée</kbd> envoie le commentaire. Cliquez sur son repère pour le modifier ou le supprimer.</p>
          <p className="local-note">Sur cette démo, les retours et leurs captures restent dans cet onglet jusqu’au rechargement.</p>
          <span className="count" aria-live="polite">{feedbacks.length} {feedbacks.length === 1 ? 'commentaire' : 'commentaires'}</span>
        </div>
        {feedbacks.length === 0 ? (
          <figure className="example-figure">
            <video controls playsInline muted preload="none" poster={poster} width="1024" height="604"
              aria-label="Démonstration silencieuse de la sélection du bouton de livraison et de l’envoi d’un commentaire"
              src={recording} />
            <figcaption>Un exemple sur le bouton de livraison. <a href={example} download="exemple-feedback.png">Télécharger le PNG reçu <Download size={14} /></a></figcaption>
          </figure>
        ) : (
          <ul className="feedback-list">{feedbacks.map(({ id, message, screenshot, target, bounds, pageKey }) => (
            <li key={id}>
              <p>{message}</p>
              {screenshot && <Capture screenshot={screenshot} />}
              <details><summary>Données du retour</summary><pre><code>{JSON.stringify({ message, pageKey, target, bounds }, null, 2)}</code></pre></details>
            </li>
          ))}</ul>
        )}
      </div>
    </section>
  )
}
