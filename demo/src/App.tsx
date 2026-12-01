import { useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { FeedbackWidget, type FeedbackDraft } from '@westerbay/react-feedback'
import { ScenarioForm, type Scenario } from './ScenarioForm'
import { ScenarioDialog } from './ScenarioDialog'
import { FeedbackLog, type DemoFeedback } from './FeedbackLog'
import { ImageExample } from './ImageExample'
import { Integration, repository } from './Integration'
import hem from './media/atelier-ourlet.webp'
import { usePageMotion } from './usePageMotion'

export function App() {
  const [feedbacks, setFeedbacks] = useState<DemoFeedback[]>([])
  const [review, setReview] = useState<Scenario | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [simulation, setSimulation] = useState(0)
  const reviewTrigger = useRef<HTMLButtonElement>(null)
  const confirmation = useRef<HTMLParagraphElement>(null)
  const page = useRef<HTMLDivElement>(null)
  usePageMotion(page)

  function startAnnotation() {
    document.getElementById('exemples')?.scrollIntoView()
    // The showcase uses the same launcher as a visitor opening the floating bubble.
    document.querySelector<HTMLButtonElement>('.rfw-launcher[aria-pressed="false"]')?.click()
  }

  function submit(draft: FeedbackDraft, screenshot?: Blob) {
    const feedback = { ...draft, id: crypto.randomUUID(), screenshot }
    setFeedbacks((current) => [...current, feedback])
  }

  function edit(id: string, message: string) {
    setFeedbacks((current) => current.map((feedback) => feedback.id === id ? { ...feedback, message } : feedback))
  }

  function remove(id: string) {
    setFeedbacks((current) => current.filter((feedback) => feedback.id !== id))
  }

  function closeReview() {
    setReview(null)
    requestAnimationFrame(() => reviewTrigger.current?.focus())
  }

  function confirm() {
    if (!review) return
    setConfirmed(true)
    setReview(null)
    requestAnimationFrame(() => confirmation.current?.focus())
  }

  function restart() {
    setConfirmed(false)
    setSimulation((current) => current + 1)
    requestAnimationFrame(() => reviewTrigger.current?.focus())
  }

  return (
    <>
      <div className="page" ref={page} inert={review !== null} id="haut">
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <header className="masthead wrap">
          <a className="wordmark" href="#haut"><span className="brand-pin" aria-hidden="true" />React Feedback</a>
          <nav aria-label="Navigation principale">
            <a href="#exemples">Exemples</a><a href="#retours">Vos retours</a><a href="#integration">Intégration</a>
          </nav>
          <a className="source-link" href={repository}>GitHub <ArrowUpRight size={16} /></a>
        </header>
        <main id="contenu">
          <div className="wrap">
            <header className="hero">
              <h1>Annoter <span className="inline-swatch" aria-hidden="true"><img src={hem} alt="" /><span className="mini-pin" /></span>{' '}<span className="nowrap">une page</span></h1>
              <div className="hero-bottom">
                <p>Le widget React relie chaque commentaire à l’élément sélectionné sur la page.</p>
                <button className="action" type="button" onClick={startAnnotation}>Sélectionner un élément <ArrowDown size={18} /></button>
              </div>
            </header>
            <ImageExample />
            <ScenarioForm key={simulation} confirmed={confirmed} onReview={setReview} onRestart={restart}
              reviewTrigger={reviewTrigger} confirmation={confirmation} />
          </div>
          <FeedbackLog feedbacks={feedbacks} />
          <Integration />
        </main>
        <footer className="footer wrap">
          <a className="wordmark" href="#haut"><span className="brand-pin" aria-hidden="true" />React Feedback</a>
          <a href={repository}>Code source <ArrowUpRight size={16} /></a>
        </footer>
      </div>
      {review && <ScenarioDialog scenario={review} onCancel={closeReview} onConfirm={confirm} />}
      <FeedbackWidget enabled captureScreenshot pageKey="/demo" feedbacks={feedbacks}
        onSubmit={submit} onEdit={edit} onDelete={remove} />
    </>
  )
}
