import { captureBounds } from './index.js'

const maxScopeSide = 1600
const maxImageSide = 960
const captureDeadline = 2500
const privateContent = [
  '[data-feedback-redact]',
  'input:not([type="button"], [type="submit"], [type="reset"])',
  'textarea', 'select', '[contenteditable]:not([contenteditable="false"])',
].join(', ')

const replacedMedia = 'canvas, iframe, video'

function isPrivateMedia(node: Node): boolean {
  return node instanceof Element && node.matches(replacedMedia) && Boolean(node.closest(privateContent))
}

function measureCaptureScope(element: Element | null) {
  if (!(element instanceof HTMLElement) || element === element.ownerDocument.body) return
  if (element.closest(privateContent)) return
  // The renderer replaces these nodes and drops the original redaction marker.
  // Removing them would change the layout, so try a narrower capture scope.
  if (Array.from(element.querySelectorAll(replacedMedia)).some(isPrivateMedia)) return

  const bounds = captureBounds(element)
  if (bounds.width < 1 || bounds.height < 1 || Math.max(bounds.width, bounds.height) > maxScopeSide) return
  return { element, bounds }
}

function redactScreenshot(clone: Node) {
  if (!(clone instanceof Element)) return
  for (const element of clone.querySelectorAll<HTMLElement | SVGElement>(privateContent)) {
    element.style.setProperty('opacity', '0', 'important')
    element.style.setProperty('background-image', 'none', 'important')
    element.removeAttribute('value')
    element.removeAttribute('src')
    element.removeAttribute('srcset')
    element.replaceChildren()
  }
}

function getAncestorBackgrounds(element: HTMLElement) {
  const layers = []
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const color = getComputedStyle(parent).backgroundColor
    if (color !== 'rgba(0, 0, 0, 0)') layers.push({ color, bounds: captureBounds(parent) })
  }
  return layers
}

async function renderScreenshot(target: Element): Promise<Blob | undefined> {
  const { domToCanvas } = await import('modern-screenshot')
  if (!target.isConnected) return

  const context = target.closest('[data-feedback-capture]') ?? target.parentElement
  const scope = measureCaptureScope(context) ?? measureCaptureScope(target)
  if (!scope) return

  const { bounds: area } = scope
  const bounds = captureBounds(target)
  const left = Math.max(0, bounds.x - area.x)
  const top = Math.max(0, bounds.y - area.y)
  const right = Math.min(area.width, bounds.x + bounds.width - area.x)
  const bottom = Math.min(area.height, bounds.y + bounds.height - area.y)
  if (right <= left || bottom <= top) return

  const backgrounds = getAncestorBackgrounds(scope.element)
  let privateMediaFound = false
  const canvas = await domToCanvas(scope.element, {
    scale: 1,
    maximumCanvasSize: maxImageSide,
    timeout: 1500,
    features: { restoreScrollPosition: true },
    filter: (node) => {
      if (!isPrivateMedia(node)) return true
      // The DOM can change between measuring and cloning the scope.
      privateMediaFound = true
      return false
    },
    onCloneNode: redactScreenshot,
  })
  if (privateMediaFound || scope.element.closest(privateContent)) return
  const paint = canvas.getContext('2d')
  if (!paint || !canvas.width || !canvas.height) return

  const scaleX = canvas.width / area.width
  const scaleY = canvas.height / area.height
  // The clone omits its ancestors. Composite their colors behind its pixels, nearest first.
  paint.save()
  paint.globalCompositeOperation = 'destination-over'
  paint.scale(scaleX, scaleY)
  for (const { color, bounds } of backgrounds) {
    paint.fillStyle = color
    paint.fillRect(bounds.x - area.x, bounds.y - area.y, bounds.width, bounds.height)
  }
  paint.restore()

  const width = (right - left) * scaleX
  const height = (bottom - top) * scaleY
  const inset = Math.min(1.5, width / 4, height / 4)
  paint.strokeStyle = '#006fea'
  paint.lineWidth = inset * 2
  paint.strokeRect(left * scaleX + inset, top * scaleY + inset, width - inset * 2, height - inset * 2)

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/png'))
}

export async function captureFeedbackScreenshot(target: Element): Promise<Blob | undefined> {
  let deadline: number | undefined
  try {
    return await Promise.race([
      renderScreenshot(target),
      new Promise<undefined>((resolve) => { deadline = window.setTimeout(resolve, captureDeadline) }),
    ])
  } catch {
    // Capture is optional and its failure must leave the comment submittable.
    return undefined
  } finally {
    window.clearTimeout(deadline)
  }
}
