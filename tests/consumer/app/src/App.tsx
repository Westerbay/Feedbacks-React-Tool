import { useRef, useState } from 'react'
import { FeedbackWidget, type Feedback, type FeedbackDraft } from '@westerbay/react-feedback'
import { FeedbackCapture } from './FeedbackCapture'

type SubmitMode = 'accept' | 'fail' | 'hold'
type PayPosition = 'original' | 'moved' | 'absent' | 'duplicate'
type DemoFeedback = Feedback & { screenshot?: Blob }

const checkout = '/checkout'
const payId = 'checkout.pay'
const shippingId = 'checkout.shipping'
const payComments: Feedback[] = [
  { id: 'pay-1', pageKey: checkout, target: { kind: 'feedback-id', value: payId }, message: 'The total is clearly visible.' },
  { id: 'pay-2', pageKey: checkout, target: { kind: 'feedback-id', value: payId }, message: 'Clarify the accepted payment methods.' },
]
const shippingComment: Feedback = {
  id: 'shipping-1',
  pageKey: checkout,
  target: { kind: 'feedback-id', value: shippingId },
  message: 'Add a delivery estimate for rural areas.',
}

export function App() {
  const [enabled, setEnabled] = useState(true)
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
      throw new Error('Simulated failure')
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
        Pay
      </button>
    )
  }

  return (
    <>
      <header className="site-header">
        <span className="brand">Studio<span aria-hidden="true">.</span></span>
        <span className="preview-label">Demo checkout</span>
      </header>
      <main>
        <h1>Complete your order</h1>
        <div className="checkout">
          <section className="summary" aria-labelledby="summary-title" data-feedback-capture>
            <h2 id="summary-title">Order summary</h2>
            <div className="product">
              <div className="swatch" aria-hidden="true" />
              <div><strong>Linen placemat</strong><small>Set of two · Terracotta</small></div>
              <span>36,00 €</span>
            </div>
            <dl>
              <div><dt>Delivery</dt><dd>4,90 €</dd></div>
              <div className="total"><dt>Total including tax</dt><dd>40,90 €</dd></div>
            </dl>
            {payPosition === 'moved' && payButton()}
            <a href="#delivery" data-feedback-id="checkout.help">View delivery details</a>
            {(payPosition === 'original' || payPosition === 'duplicate') && payButton()}
            {payPosition === 'duplicate' && payButton()}
            <p className="payment-count">Simulated payments <output data-testid="payment-count">{payments}</output></p>
          </section>
          <section className="delivery" id="delivery" aria-labelledby="delivery-title">
            <h2 id="delivery-title">Delivery</h2>
            <div className="delivery-options" aria-label="Delivery options" tabIndex={0}>
              <article data-feedback-id={shippingId}>
                <h3>Standard delivery</h3>
                <p>Home delivery within 3 to 5 business days.</p>
              </article>
              <article>
                <h3>Pickup point</h3>
                <p>Pick up at a partner store.</p>
              </article>
              <article>
                <h3>Studio pickup</h3>
                <p>Available Tuesday through Saturday.</p>
              </article>
            </div>
          </section>
        </div>
        <section className="qa" aria-labelledby="qa-title">
          <h2 id="qa-title">QA controls</h2>
          <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.currentTarget.checked)} /> Widget enabled</label>
          <div className="qa-controls">
            <label>Next submission
              <select value={submitMode} onChange={(event) => setSubmitMode(event.currentTarget.value as SubmitMode)}>
                <option value="accept">Succeed</option>
                <option value="fail">Fail once</option>
                <option value="hold">Wait for a response</option>
              </select>
            </label>
            <label>Widget page
              <select value={pageKey} onChange={(event) => setPageKey(event.currentTarget.value)}>
                <option value={checkout}>Checkout</option>
                <option value="/confirmation">Confirmation</option>
              </select>
            </label>
            <label>Pay button position
              <select value={payPosition} onChange={(event) => setPayPosition(event.currentTarget.value as PayPosition)}>
                <option value="original">After the link</option>
                <option value="moved">Before the link</option>
                <option value="absent">Removed</option>
                <option value="duplicate">Duplicated</option>
              </select>
            </label>
          </div>
          <div className="qa-actions">
            <button type="button" onClick={() => setFeedbacks([...payComments])}>Load two comments on Pay</button>
            <button type="button" onClick={() => setFeedbacks([shippingComment])}>Load one comment on standard delivery</button>
            <button type="button" onClick={() => setFeedbacks((current) => current.slice(1))}>Remove the first comment</button>
            <button type="button" onClick={releasePending} disabled={pendingCount === 0}>Resolve pending submission</button>
          </div>
          <p>Submission attempts <output data-testid="submit-count">{drafts.length}</output></p>
          {drafts.length > 0 && (
            <details>
              <summary>Last received data</summary>
              <pre data-testid="last-draft">{JSON.stringify(drafts.at(-1), null, 2)}</pre>
            </details>
          )}
          {captures.length > 0 && (
            <section className="qa-captures" aria-labelledby="captures-title" data-feedback-redact>
              <h3 id="captures-title">Received screenshots</h3>
              <div className="qa-capture-grid">
                {captures.map(({ id, message, screenshot }) => (
                  <FeedbackCapture key={id} message={message} screenshot={screenshot} />
                ))}
              </div>
            </section>
          )}
        </section>
      </main>
      <FeedbackWidget enabled={enabled} captureScreenshot pageKey={pageKey} feedbacks={feedbacks} onSubmit={submit}
        onEdit={editFeedback} onDelete={deleteFeedback} />
    </>
  )
}
