import { useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { FeedbackWidget, type FeedbackDraft } from '@westerbay/react-feedback'
import { Checkout, type Order, type Review } from './Checkout'
import { OrderDialog } from './OrderDialog'
import { FeedbackLog, type DemoFeedback } from './FeedbackLog'
import { Storefront } from './Storefront'
import type { Fabric } from './catalog'
import { Integration, repository } from './Integration'
import hem from './media/atelier-ourlet.webp'
import { usePageMotion } from './usePageMotion'

export function App() {
  const [feedbacks, setFeedbacks] = useState<DemoFeedback[]>([])
  const [review, setReview] = useState<Review | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [fabric, setFabric] = useState<Fabric>('tomate')
  const [simulation, setSimulation] = useState(0)
  const reviewTrigger = useRef<HTMLButtonElement>(null)
  const confirmation = useRef<HTMLParagraphElement>(null)
  const page = useRef<HTMLDivElement>(null)
  usePageMotion(page)

  function annotateStorefront() {
    document.getElementById('boutique')?.scrollIntoView()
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
    setOrder({ total: review.total, name: review.name })
    setReview(null)
    requestAnimationFrame(() => confirmation.current?.focus())
  }

  function restart() {
    setOrder(null)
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
            <a href="#boutique">La démo</a><a href="#retours">Vos retours</a><a href="#integration">Intégration</a>
          </nav>
          <a className="source-link" href={repository}>GitHub <ArrowUpRight size={16} /></a>
        </header>
        <main id="contenu">
          <div className="wrap">
            <header className="hero">
              <h1>Un mot, <span className="inline-swatch" aria-hidden="true"><img src={hem} alt="" /><span className="mini-pin" /></span>{' '}<span className="nowrap">juste ici.</span></h1>
              <div className="hero-bottom">
                <p>Avec React Feedback, cliquez sur une photo, un champ ou un bouton pour y laisser un commentaire.</p>
                <button className="action" type="button" onClick={annotateStorefront}>Annoter la boutique <ArrowDown size={18} /></button>
              </div>
            </header>
            <Storefront fabric={fabric} onFabric={setFabric} locked={order !== null} />
            <Checkout key={simulation} order={order} fabric={fabric} onReview={setReview} onRestart={restart}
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
      {review && <OrderDialog review={review} onCancel={closeReview} onConfirm={confirm} />}
      <FeedbackWidget enabled captureScreenshot pageKey="/commande" feedbacks={feedbacks}
        onSubmit={submit} onEdit={edit} onDelete={remove} />
    </>
  )
}
