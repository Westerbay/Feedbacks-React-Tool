import { ArrowUpRight } from 'lucide-react'
import { CodeBlock } from './CodeBlock'

const repository = 'https://github.com/Westerbay/Feedbacks-React-Tool'
export const guideUrl = repository + '#intégration'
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
          <h2 id="integration-title">Intégration React</h2>
          <p>Montez le widget à la racine de votre application React. Vous lui fournissez les retours à afficher et la fonction qui les enregistre.</p>
          <a className="guide-link" href={guideUrl}>Lire le guide d’intégration <ArrowUpRight size={17} /></a>
        </div>
        <div className="code-sample">
          <div className="code-title">App.tsx</div>
          <CodeBlock language="tsx" label="Extrait d’intégration React">{example}</CodeBlock>
          <p><code>saveFeedback(draft, screenshot?)</code> reçoit le texte, la page, la cible et ses coordonnées dans <code>draft</code>, puis un PNG quand la capture est disponible.</p>
        </div>
      </div>
    </section>
  )
}
