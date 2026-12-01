import { captureBounds } from './index.js'

type Viewport = { left: number; top: number; width: number; height: number }
export type FixedBackgrounds = Map<HTMLElement, Viewport | null>

export function recordFixedBackground(boxes: FixedBackgrounds, box: HTMLElement, source: Element) {
  // CSS uses scroll attachment for fixed backgrounds inside transformed elements.
  for (let parent: Element | null = source; parent; parent = parent.parentElement) {
    const css = getComputedStyle(parent)
    if ([css.transform, css.translate, css.rotate, css.scale].some(value => value && value !== 'none')) {
      boxes.set(box, null)
      return
    }
  }
  const { x, y } = captureBounds(source)
  const root = source.ownerDocument.documentElement
  boxes.set(box, { left: -x, top: -y, width: root.clientWidth, height: root.clientHeight })
}

function hasFixedImage(css: CSSStyleDeclaration) {
  return css.backgroundAttachment.includes('fixed') && Boolean(css.backgroundImage) && css.backgroundImage !== 'none'
}

export function matchFixedBackgrounds(clone: HTMLElement, sources: Element[], boxes: FixedBackgrounds) {
  const fixed = [clone, ...clone.querySelectorAll<HTMLElement>('[style*="fixed"]')]
    .filter(box => box.style && hasFixedImage(box.style))
  if (!fixed.length) return
  // The renderer visits sources in document order, including assigned slots and shadow children.
  const originals = sources.filter(el => hasFixedImage(getComputedStyle(el)))
  if (originals.length === fixed.length) {
    fixed.forEach((box, i) => recordFixedBackground(boxes, box, originals[i]))
  }
}

// Only top-level commas separate computed CSS layers. Gradients, functions and
// quoted image URLs can each contain commas of their own.
function cssLayers(value: string) {
  const layers: string[] = []
  let start = 0
  let depth = 0
  let quote = ''
  for (let i = 0; i < value.length; i++) {
    const char = value[i]
    if (char === '\\') i++
    else if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === '(') depth++
    else if (char === ')') depth--
    else if (char === ',' && !depth) {
      layers.push(value.slice(start, i).trim())
      start = i + 1
    }
  }
  return [...layers, value.slice(start).trim()]
}

function viewportImage(doc: Document, viewport: Viewport, image: string, size: string, position: string, repeat: string) {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('width', String(viewport.width))
  svg.setAttribute('height', String(viewport.height))
  const frame = doc.createElementNS('http://www.w3.org/2000/svg', 'foreignObject')
  frame.setAttribute('width', '100%')
  frame.setAttribute('height', '100%')
  const box = doc.createElement('div')
  Object.assign(box.style, {
    width: '100%', height: '100%', backgroundImage: image,
    backgroundSize: size, backgroundPosition: position, backgroundRepeat: repeat,
  })
  frame.append(box)
  svg.append(frame)
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}")`
}

export function rebaseFixedBackgrounds(box: HTMLElement, viewport: Viewport | null) {
  const style = box.style
  if (!hasFixedImage(style)) return
  if (!viewport) {
    style.backgroundAttachment = style.backgroundAttachment.replace(/\bfixed\b/g, 'scroll')
    return
  }
  const images = cssLayers(style.backgroundImage)
  // CSS repeats shorter property lists up to the number of images.
  const expand = (value: string) => {
    const items = cssLayers(value)
    return images.map((_, i) => items[i % items.length])
  }
  const attachments = expand(style.backgroundAttachment)
  const sizes = expand(style.backgroundSize || 'auto')
  const positions = expand(style.backgroundPosition || '0% 0%')
  const repeats = expand(style.backgroundRepeat || 'repeat')
  const origins = expand(style.backgroundOrigin || 'padding-box')
  images.forEach((image, i) => {
    if (attachments[i] !== 'fixed' || image === 'none') return
    attachments[i] = 'scroll'
    origins[i] = 'border-box'
    // Paint in screen coordinates, then place the tile relative to this border box.
    // The browser still handles stacking, clipping and blending with the scroll layers.
    images[i] = viewportImage(box.ownerDocument, viewport, image, sizes[i], positions[i], repeats[i])
    sizes[i] = `${viewport.width}px ${viewport.height}px`
    positions[i] = `${viewport.left}px ${viewport.top}px`
    repeats[i] = 'no-repeat'
  })
  style.backgroundOrigin = origins.join(', ')
  style.backgroundAttachment = attachments.join(', ')
  style.backgroundImage = images.join(', ')
  style.backgroundSize = sizes.join(', ')
  style.backgroundPosition = positions.join(', ')
  style.backgroundRepeat = repeats.join(', ')
}
