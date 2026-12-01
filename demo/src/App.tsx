import { useRef, useState } from 'react'
import { ArrowUpRight, MessageSquare, ScanLine } from 'lucide-react'
import { FeedbackWidget, type FeedbackDraft } from '@westerbay/react-feedback'
import { Checkout, type Order, type Review } from './Checkout'
import { OrderDialog } from './OrderDialog'
import { FeedbackLog, type DemoFeedback } from './FeedbackLog'

const pageKey = '/commande'

export function App() {
  const [feedbacks, setFeedbacks] = useState<DemoFeedback[]>([])
  const [review, setReview] = useState<Review | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [simulation, setSimulation] = useState(0)
  const reviewTrigger = useRef<HTMLButtonElement>(null)
  const confirmation = useRef<HTMLParagraphElement>(null)

  function submit({ pageKey, target, message }: FeedbackDraft, screenshot?: Blob) {
    setFeedbacks((current) => [...current, { id: crypto.randomUUID(), pageKey, target, message, screenshot }])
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

  return (
    <>
      <div className="workspace" inert={review !== null}>
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <header className="masthead">
          <div className="shell masthead-inner">
            <span className="site-name"><MessageSquare size={19} aria-hidden="true" /> React Feedback</span>
            <a className="source-link" href="https://github.com/Westerbay/Feedbacks-React-Tool">
              GitHub <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </header>
        <main className="shell" id="contenu">
          <header className="intro">
            <h1>Démo interactive</h1>
            <p>Ouvrez la bulle en bas à droite pour annoter cette commande fictive.</p>
          </header>
          <div className="workspace-grid">
            <Checkout
              key={simulation}
              order={order}
              onReview={setReview}
              onRestart={() => {
                setOrder(null)
                setSimulation((current) => current + 1)
                requestAnimationFrame(() => reviewTrigger.current?.focus())
              }}
              reviewTrigger={reviewTrigger}
              confirmation={confirmation}
            />
            <aside className="guide" aria-labelledby="guide-title">
              <div className="guide-header">
                <ScanLine size={22} aria-hidden="true" />
                <h2 id="guide-title">Mode d’emploi</h2>
              </div>
              <ol className="steps">
                <li>Choisissez un élément à annoter, par exemple la liste des destinations.</li>
                <li>Au clavier, utilisez les flèches pour parcourir les éléments et <kbd>Entrée</kbd> pour les sélectionner.</li>
                <li>Envoyez votre commentaire, puis ouvrez son repère pour le relire, le modifier ou le supprimer.</li>
              </ol>
              <FeedbackLog feedbacks={feedbacks} />
            </aside>
          </div>
        </main>
        <footer className="shell footer">Les commentaires et les captures restent dans cet onglet jusqu’au rechargement.</footer>
      </div>
      {review && <OrderDialog review={review} onCancel={closeReview} onConfirm={confirm} />}
      <FeedbackWidget enabled captureScreenshot pageKey={pageKey} feedbacks={feedbacks}
        onSubmit={submit} onEdit={edit} onDelete={remove} />
    </>
  )
}
