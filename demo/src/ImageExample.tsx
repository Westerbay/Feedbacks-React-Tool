import { useState } from 'react'
import { ArrowDown, Maximize2, X } from 'lucide-react'
import { images, type ImageKey } from './examples'

export function ImageExample() {
  const [selected, setSelected] = useState<ImageKey>('table')
  const [detail, setDetail] = useState(false)
  const image = images[selected]

  function selectImage(value: ImageKey) {
    setSelected(value)
    setDetail(false)
  }

  return (
    <section className="image-example" id="exemples" aria-labelledby="viewer-title" tabIndex={-1}>
      <div className="image-stage" data-feedback-capture>
        <img className={detail ? 'stage-image close-up' : 'stage-image'} src={detail ? image.detail : image.image}
          width="1536" height="1024" alt={detail ? image.detailAlt : image.alt} data-feedback-id="viewer.image" />
        <button type="button" className="zoom" aria-pressed={detail} data-feedback-id="viewer.zoom" onClick={() => setDetail(!detail)}>
          {detail ? <X size={15} /> : <Maximize2 size={15} />} {detail ? 'Overview' : 'See details'}
        </button>
      </div>
      <div className="viewer-controls" data-feedback-capture>
        <h2 id="viewer-title">Image viewer</h2>
        <p>In feedback mode, you can comment on the See details button without activating it.</p>
        <fieldset className="image-options">
          <legend>Displayed image</legend>
          {(Object.keys(images) as ImageKey[]).map((value) => (
            <label key={value} data-feedback-id={`viewer.image.${value}`}>
              <input type="radio" name="image" value={value} checked={value === selected} onChange={() => selectImage(value)} />
              {images[value].label}
            </label>
          ))}
        </fieldset>
        <a className="example-link" data-feedback-id="viewer.form" href="#formulaire">Try the form <ArrowDown size={16} /></a>
      </div>
    </section>
  )
}
