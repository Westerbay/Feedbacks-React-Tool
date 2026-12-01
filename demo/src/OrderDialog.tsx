import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { Review } from './Checkout'
import { price } from './catalog'

type OrderDialogProps = { review: Review; onCancel: () => void; onConfirm: () => void }

export function OrderDialog({ review, onCancel, onConfirm }: OrderDialogProps) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])

  return (
    <div className="dialog-overlay">
      {/* The widget's body portal remains keyboard-accessible while the checkout is inert. */}
      <section role="dialog" aria-labelledby="review-title" className="order-dialog" data-feedback-capture
        onKeyDown={(event) => {
          if (event.key === 'Escape') onCancel()
        }}>
        <div className="dialog-header">
          <h2 id="review-title" tabIndex={-1} ref={title}>Vérifier la commande</h2>
          <button type="button" className="close-dialog" aria-label="Fermer la confirmation" onClick={onCancel}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <dl className="amounts">
          <div data-feedback-redact><dt>Destinataire</dt><dd>{review.name}</dd></div>
          <div><dt>Destination</dt><dd>{review.destination}</dd></div>
          <div><dt>Livraison</dt><dd>{review.deliveryLabel}</dd></div>
          <div className="total" data-feedback-id="dialog.total"><dt>Total TTC</dt><dd>{price(review.total)}</dd></div>
        </dl>
        <div className="dialog-actions">
          <button type="button" className="control secondary" onClick={onCancel}>Retour</button>
          <button type="button" className="control primary" data-feedback-id="dialog.confirm" onClick={onConfirm}>
            Confirmer la simulation
          </button>
        </div>
      </section>
    </div>
  )
}
