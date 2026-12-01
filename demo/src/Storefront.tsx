import { useState } from 'react'
import { ArrowDown, Maximize2, X } from 'lucide-react'
import { fabrics, itemPrice, type Fabric } from './catalog'

type Props = { fabric: Fabric; onFabric: (value: Fabric) => void; locked: boolean }

export function Storefront({ fabric, onFabric, locked }: Props) {
  const [detail, setDetail] = useState(false)
  const product = fabrics[fabric]
  function choose(value: Fabric) {
    onFabric(value)
    setDetail(false)
  }

  return (
    <section className="storefront" id="boutique" aria-labelledby="product-name" tabIndex={-1}>
      <div className="product-stage" data-feedback-capture>
        <img className={detail ? 'stage-image close-up' : 'stage-image'} src={detail ? product.detail : product.image}
          width="1536" height="1024" alt={detail ? 'Détail du tissage et de la couture du lin ' + product.label.toLowerCase() : product.alt}
          data-feedback-id="atelier.photo" />
        <span className="atelier-word" aria-label="Atelier">Atelier.</span>
        <button type="button" className="zoom" aria-pressed={detail} data-feedback-id="atelier.zoom" onClick={() => setDetail(!detail)}>
          {detail ? <X size={15} /> : <Maximize2 size={15} />} {detail ? 'Vue d’ensemble' : 'Voir la matière'}
        </button>
      </div>
      <div className="product-copy" data-feedback-capture>
        <h2 id="product-name">Le set en lin</h2>
        <p className="product-price">{itemPrice} € <span>la paire</span></p>
        <p>Deux sets en lin lavé, souples et légèrement froissés. Un double ourlet dessine le bord.</p>
        <fieldset className="swatches" disabled={locked}>
          <legend>Coloris <strong aria-live="polite">{product.label}</strong></legend>
          {(Object.keys(fabrics) as Fabric[]).map((value) => (
            <label key={value} data-feedback-id={`atelier.coloris.${value}`} className={'swatch ' + value}>
              <input type="radio" name="coloris" value={value} checked={value === fabric} onChange={() => choose(value)} />
              <span className="sr-only">{fabrics[value].label}</span>
            </label>
          ))}
        </fieldset>
        <a className="store-link" data-feedback-id="atelier.livraison" href="#livraison">Choisir la livraison <ArrowDown size={16} /></a>
      </div>
    </section>
  )
}
