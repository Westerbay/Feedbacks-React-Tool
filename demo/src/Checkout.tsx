import { useState, type FormEvent, type RefObject } from 'react'
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react'
import linen from './linen.webp'

const deliveries = [
  { id: 'relay', label: 'Point relais', detail: '3 à 5 jours ouvrés', cost: 3.9 },
  { id: 'home', label: 'À domicile', detail: '2 à 3 jours ouvrés', cost: 5.9 },
] as const
const itemPrice = 36
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const price = (amount: number) => euro.format(amount)

export type Order = { name: string; total: number }
export type Review = Order & { deliveryLabel: string; destination: string }
type CheckoutProps = {
  onReview: (review: Review) => void
  onRestart: () => void
  order: Order | null
  reviewTrigger: RefObject<HTMLButtonElement | null>
  confirmation: RefObject<HTMLParagraphElement | null>
}

export function Checkout({ onReview, onRestart, order, reviewTrigger, confirmation }: CheckoutProps) {
  const [deliveryId, setDeliveryId] = useState<string>(deliveries[0].id)
  const [gift, setGift] = useState(false)
  const delivery = deliveries.find(({ id }) => id === deliveryId) ?? deliveries[0]
  const giftPrice = gift ? 2 : 0
  const total = itemPrice + delivery.cost + giftPrice

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onReview({
      name: String(form.get('name')),
      destination: String(form.get('destination')),
      deliveryLabel: delivery.label,
      total,
    })
  }

  return (
    <section className="shop" aria-labelledby="checkout-title">
      <header className="shop-header">
        <h2 id="checkout-title">Atelier<span aria-hidden="true">.</span></h2>
        <span>Commande simulée</span>
      </header>
      <form className="checkout" onSubmit={review} aria-label="Commande Atelier">
        <section className="delivery" aria-labelledby="delivery-title" data-feedback-capture>
          <h3 id="delivery-title">Livraison</h3>
          <fieldset disabled={order !== null}>
            <fieldset>
              <legend>Mode de livraison</legend>
              {deliveries.map(({ id, label, cost, detail }) => (
                <label className="delivery-option" key={id} data-feedback-id={`checkout.delivery.${id}`}>
                  <input type="radio" name="delivery" value={id} checked={deliveryId === id}
                    onChange={() => setDeliveryId(id)} />
                  <span><strong>{label}</strong><small>{detail}</small></span>
                  <span>{price(cost)}</span>
                </label>
              ))}
            </fieldset>
            <label className="field">
              Destination
              <span className="select-control">
                <select name="destination" data-feedback-id="checkout.destination">
                  <option>France métropolitaine</option>
                  <option>Belgique</option>
                  <option>Luxembourg</option>
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            </label>
            <label className="field">
              Nom du destinataire
              <input name="name" defaultValue="Camille Martin" required data-feedback-id="checkout.recipient" />
            </label>
            <label className="gift" data-feedback-id="checkout.gift">
              <input type="checkbox" checked={gift} onChange={(event) => setGift(event.currentTarget.checked)} />
              Emballage cadeau (+ {price(2)})
            </label>
          </fieldset>
        </section>
        <section className="summary" aria-labelledby="summary-title" data-feedback-capture>
          <h3 id="summary-title">Récapitulatif</h3>
          <div className="product" data-feedback-id="checkout.product">
            <img src={linen} alt="Sets en lin naturel et terracotta" width="672" height="274" />
            <div><strong>Sets de table en lin</strong><small>Naturel · En lot de deux</small></div>
          </div>
          <dl className="amounts">
            <div><dt>Articles</dt><dd>{price(itemPrice)}</dd></div>
            <div><dt>Livraison</dt><dd>{price(delivery.cost)}</dd></div>
            {gift && <div><dt>Emballage</dt><dd>{price(giftPrice)}</dd></div>}
            <div className="total" data-feedback-id="checkout.total"><dt>Total TTC</dt><dd>{price(total)}</dd></div>
          </dl>
          {order ? (
            <div className="order-success">
              <p ref={confirmation} tabIndex={-1}><CheckCircle2 size={17} aria-hidden="true" /> Commande simulée confirmée</p>
              <small data-feedback-redact>{order.name} · {price(order.total)}</small>
              <button type="button" className="control secondary" onClick={onRestart}>Nouvelle simulation</button>
            </div>
          ) : (
            <button type="submit" className="control primary" ref={reviewTrigger} data-feedback-id="checkout.review">
              Vérifier la commande <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
          <p className="checkout-note">Aucun paiement ni envoi réel.</p>
        </section>
      </form>
    </section>
  )
}
