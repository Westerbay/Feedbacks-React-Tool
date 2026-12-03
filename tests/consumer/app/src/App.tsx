import { useRef, useState } from 'react'
import { FeedbackWidget, type Feedback, type FeedbackDraft } from '@westerbay/react-feedback'
import { FeedbackCapture } from './FeedbackCapture'

type SubmitMode = 'accept' | 'fail' | 'hold'
type PayPosition = 'original' | 'moved' | 'absent' | 'duplicate'
type DemoFeedback = Feedback & { screenshot?: Blob }

const checkout = '/commande'
const payId = 'checkout.pay'
const shippingId = 'checkout.shipping'
const payComments: Feedback[] = [
  { id: 'pay-1', pageKey: checkout, target: { kind: 'feedback-id', value: payId }, message: 'Le total est bien visible.' },
  { id: 'pay-2', pageKey: checkout, target: { kind: 'feedback-id', value: payId }, message: 'Préciser les moyens de paiement acceptés.' },
]
const shippingComment: Feedback = {
  id: 'shipping-1',
  pageKey: checkout,
  target: { kind: 'feedback-id', value: shippingId },
  message: 'Ajouter une estimation de livraison pour les zones rurales.',
}

export function App() {
  const [enabled, setEnabled] = useState(true)
  const [markedOnly, setMarkedOnly] = useState(false)
  const [pageKey, setPageKey] = useState(checkout)
  const [feedbacks, setFeedbacks] = useState<DemoFeedback[]>([])
  const [payPosition, setPayPosition] = useState<PayPosition>('original')
  const [payments, setPayments] = useState(0)
  const [submitMode, setSubmitMode] = useState<SubmitMode>('accept')
  const [drafts, setDrafts] = useState<FeedbackDraft[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const pending = useRef<Array<() => void>>([])
  const captures = feedbacks.flatMap(({ id, message, screenshot }) => screenshot ? [{ id, message, screenshot }] : [])

  async function submit(draft: FeedbackDraft, screenshot?: Blob) {
    setDrafts((current) => [...current, draft])
    if (submitMode === 'fail') {
      setSubmitMode('accept')
      throw new Error('Échec simulé')
    }
    if (submitMode === 'hold') {
      await new Promise<void>((resolve) => {
        pending.current.push(resolve)
        setPendingCount(pending.current.length)
      })
    }
    const { message, pageKey, target } = draft
    setFeedbacks((current) => [...current, { id: crypto.randomUUID(), message, pageKey, target, screenshot }])
  }

  function releasePending() {
    pending.current.shift()?.()
    setPendingCount(pending.current.length)
  }

  function editFeedback(id: string, message: string) {
    setFeedbacks((current) => current.map((comment) => comment.id === id ? { ...comment, message } : comment))
  }

  function deleteFeedback(id: string) {
    setFeedbacks((current) => current.filter((comment) => comment.id !== id))
  }

  function payButton() {
    return (
      <button className="pay" type="button" data-feedback-id={payId} onClick={() => setPayments((count) => count + 1)}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="M3 10h18m-14 5h3" />
        </svg>
        Payer
      </button>
    )
  }

  return (
    <>
      <header className="site-header">
        <span className="brand">Atelier<span aria-hidden="true">.</span></span>
        <span className="preview-label">Commande de démonstration</span>
      </header>
      <main>
        <h1>Finaliser la commande</h1>
        <div className="checkout">
          <section className="summary" aria-labelledby="summary-title" data-feedback-capture>
            <h2 id="summary-title">Récapitulatif</h2>
            <div className="product">
              <div className="swatch" aria-hidden="true" />
              <div><strong>Set de table en lin</strong><small>Lot de deux · Terracotta</small></div>
              <span>36,00 €</span>
            </div>
            <dl>
              <div><dt>Livraison</dt><dd>4,90 €</dd></div>
              <div className="total"><dt>Total TTC</dt><dd>40,90 €</dd></div>
            </dl>
            {payPosition === 'moved' && payButton()}
            <a href="#livraison" data-feedback-id="checkout.help">Consulter les modalités de livraison</a>
            {(payPosition === 'original' || payPosition === 'duplicate') && payButton()}
            {payPosition === 'duplicate' && payButton()}
            <p className="payment-count">Paiements simulés <output data-testid="payment-count">{payments}</output></p>
          </section>
          <section className="delivery" id="livraison" aria-labelledby="delivery-title">
            <h2 id="delivery-title">Livraison</h2>
            <div className="delivery-options" aria-label="Options de livraison" tabIndex={0}>
              <article data-feedback-id={shippingId}>
                <h3>Colissimo</h3>
                <p>À domicile sous 3 à 5 jours ouvrés.</p>
              </article>
              <article>
                <h3>Point relais</h3>
                <p>Retrait en boutique partenaire.</p>
              </article>
              <article>
                <h3>Retrait à l’atelier</h3>
                <p>Disponible du mardi au samedi.</p>
              </article>
            </div>
          </section>
        </div>
        <section className="qa" aria-labelledby="qa-title">
          <h2 id="qa-title">Commandes de recette</h2>
          <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.currentTarget.checked)} /> Widget actif</label>
          <label><input type="checkbox" checked={markedOnly} onChange={(event) => setMarkedOnly(event.currentTarget.checked)} /> Capturer uniquement les zones marquées</label>
          <div className="qa-controls">
            <label>Prochain envoi
              <select value={submitMode} onChange={(event) => setSubmitMode(event.currentTarget.value as SubmitMode)}>
                <option value="accept">Réussir</option>
                <option value="fail">Échouer une fois</option>
                <option value="hold">Attendre une réponse</option>
              </select>
            </label>
            <label>Page du widget
              <select value={pageKey} onChange={(event) => setPageKey(event.currentTarget.value)}>
                <option value={checkout}>Commande</option>
                <option value="/confirmation">Confirmation</option>
              </select>
            </label>
            <label>Position de Payer
              <select value={payPosition} onChange={(event) => setPayPosition(event.currentTarget.value as PayPosition)}>
                <option value="original">Après le lien</option>
                <option value="moved">Avant le lien</option>
                <option value="absent">Retiré</option>
                <option value="duplicate">Dupliqué</option>
              </select>
            </label>
          </div>
          <div className="qa-actions">
            <button type="button" onClick={() => setFeedbacks([...payComments])}>Charger deux retours sur Payer</button>
            <button type="button" onClick={() => setFeedbacks([shippingComment])}>Charger un retour sur Colissimo</button>
            <button type="button" onClick={() => setFeedbacks((current) => current.slice(1))}>Retirer le premier retour</button>
            <button type="button" onClick={releasePending} disabled={pendingCount === 0}>Résoudre l’envoi en attente</button>
          </div>
          <p>Tentatives d’envoi <output data-testid="submit-count">{drafts.length}</output></p>
          {drafts.length > 0 && (
            <details>
              <summary>Dernières données reçues</summary>
              <pre data-testid="last-draft">{JSON.stringify(drafts.at(-1), null, 2)}</pre>
            </details>
          )}
          {captures.length > 0 && (
            <section className="qa-captures" aria-labelledby="captures-title" data-feedback-redact>
              <h3 id="captures-title">Captures reçues</h3>
              <div className="qa-capture-grid">
                {captures.map(({ id, message, screenshot }) => (
                  <FeedbackCapture key={id} message={message} screenshot={screenshot} />
                ))}
              </div>
            </section>
          )}
        </section>
      </main>
      <FeedbackWidget enabled={enabled} captureScreenshot screenshotScope={markedOnly ? 'marked' : 'parent'} pageKey={pageKey} feedbacks={feedbacks} onSubmit={submit}
        onEdit={editFeedback} onDelete={deleteFeedback} />
    </>
  )
}
