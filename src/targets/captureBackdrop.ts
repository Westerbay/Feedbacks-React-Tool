import { captureBounds } from './index.js'

const imageProperties = [
  'background-image', 'background-position', 'background-size', 'background-repeat',
  'background-origin', 'background-clip', 'background-blend-mode',
]

function backgroundBox(doc: Document, x: number, y: number, width: number, height: number) {
  const box = doc.createElement('div')
  Object.assign(box.style, {
    position: 'absolute', boxSizing: 'border-box',
    left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`,
  })
  return box
}

export function createCaptureBackdrop(scope: HTMLElement, area: ReturnType<typeof captureBounds>) {
  const doc = scope.ownerDocument
  const backdrop = doc.createElementNS('http://www.w3.org/2000/svg', 'foreignObject')
  backdrop.setAttribute('width', '100%')
  backdrop.setAttribute('height', '100%')

  for (let parent = scope.parentElement; parent; parent = parent.parentElement) {
    const css = getComputedStyle(parent)
    if (css.backgroundImage === 'none' && css.backgroundColor === 'rgba(0, 0, 0, 0)') continue

    const { x, y, width, height } = captureBounds(parent)
    const layer = backgroundBox(doc, x - area.x, y - area.y, width, height)
    layer.style.backgroundColor = css.backgroundColor
    layer.style.borderRadius = css.borderRadius
    let imageBox = layer
    if (css.backgroundAttachment === 'fixed' && css.backgroundClip === 'border-box' && css.backgroundBlendMode === 'normal') {
      // Size fixed images against the page viewport and clip them at the section.
      imageBox = backgroundBox(doc, -x, -y, doc.documentElement.clientWidth, doc.documentElement.clientHeight)
      layer.style.overflow = 'hidden'
      layer.append(imageBox)
    } else {
      // Transparent borders and padding preserve the background-origin and clip boxes.
      layer.style.borderStyle = 'solid'
      layer.style.borderColor = 'transparent'
      layer.style.borderWidth = css.borderWidth
      layer.style.padding = css.padding
      layer.style.backgroundAttachment = css.backgroundAttachment
    }
    for (const property of imageProperties) {
      imageBox.style.setProperty(property, css.getPropertyValue(property))
    }
    backdrop.prepend(layer)
  }
  return backdrop
}
