import { ArrowUpRight } from 'lucide-react'

const repository = 'https://github.com/Westerbay/Feedbacks-React-Tool'
export const guideUrl = repository + '#intégration'
export { repository }

export function Integration() {
  return (
    <section className="integration" id="integration" aria-labelledby="integration-title">
      <div className="wrap integration-grid">
        <div>
          <h2 id="integration-title">Dans votre projet.</h2>
          <p>Montez le widget à la racine de votre application React. Vous lui fournissez les retours à afficher et la fonction qui les enregistre.</p>
          <a className="guide-link" href={guideUrl}>Lire le guide d’intégration <ArrowUpRight size={17} /></a>
        </div>
        <div className="code-sample">
          <div className="code-title">App.tsx</div>
          <pre tabIndex={0} aria-label="Extrait d’intégration React"><code><span className="token">import</span>{' { FeedbackWidget }\n  from '}<span className="string">'@westerbay/react-feedback'</span>{'\n'}<span className="token">import</span>{' '}<span className="string">'@westerbay/react-feedback/style.css'</span>{'\n\n<'}<span className="component">FeedbackWidget</span>{'\n  enabled={isPreview}\n  feedbacks={feedbacks}\n  captureScreenshot\n  onSubmit={saveFeedback}\n/>'}</code></pre>
          <p><code>saveFeedback(draft, screenshot?)</code> reçoit le texte, la page, la cible et ses coordonnées dans <code>draft</code>, puis un PNG quand la capture est disponible.</p>
        </div>
      </div>
    </section>
  )
}
