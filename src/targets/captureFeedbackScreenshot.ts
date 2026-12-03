import { matchFixedBackgrounds, rebaseFixedBackgrounds } from './fixedBackgrounds.js'
import { createCaptureBackdrop } from './captureBackdrop.js'
import type { FeedbackWidgetProps } from '../contracts.js'
import { captureBounds, privateContent } from './index.js'

const maxScopeSide = 1600
const maxImageSide = 960
const captureDeadline = 2500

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

function captureContext(target: Element, markedOnly: boolean) {
  const marked = target.closest('[data-feedback-capture]')
  return marked ?? (markedOnly ? null : target.parentElement)
}

async function renderScreenshot(target: Element, markedOnly: boolean): Promise<Blob | undefined> {
  const context = captureContext(target, markedOnly)
  if (!context || target.closest(privateContent)) return
  const { renderCaptureCanvas } = await import('./renderCaptureCanvas.js')
  if (!target.isConnected) return

  const scope = measureCaptureScope(context) ?? measureCaptureScope(target)
  if (!scope) return

  const { bounds: area } = scope
  const bounds = captureBounds(target)
  const left = Math.max(0, bounds.x - area.x)
  const top = Math.max(0, bounds.y - area.y)
  const right = Math.min(area.width, bounds.x + bounds.width - area.x)
  const bottom = Math.min(area.height, bounds.y + bounds.height - area.y)
  if (right <= left || bottom <= top) return

  const { backdrop, fixedBoxes } = createCaptureBackdrop(scope.element, area, markedOnly)
  const doc = scope.element.ownerDocument
  const sources: Element[] = [scope.element]
  let privateMediaFound = false
  const canvas = await renderCaptureCanvas(scope.element, {
    width: Math.floor(area.width),
    height: Math.floor(area.height),
    scale: 1,
    maximumCanvasSize: maxImageSide,
    timeout: 1500,
    features: { restoreScrollPosition: true },
    filter: (node) => {
      if (node instanceof Element && node.closest('.rfw-root')) return false
      if (!isPrivateMedia(node)) {
        if (node instanceof Element) sources.push(node)
        return true
      }
      // The DOM can change between measuring and cloning the scope.
      privateMediaFound = true
      return false
    },
    onCloneNode(clone) {
      if (!(clone instanceof HTMLElement)) return
      matchFixedBackgrounds(clone, sources, fixedBoxes)
      redactScreenshot(clone)
      // Let the renderer embed background URLs alongside the content's own assets.
      clone.appendChild(backdrop)
    },
    onEmbedNode(clone) {
      // Only wrap image URLs after the renderer has embedded their bytes.
      for (const [box, viewport] of fixedBoxes) {
        if (clone.contains(box)) rebaseFixedBackgrounds(box, viewport)
      }
    },
    onCreateForeignObjectSvg() {
      // Keep foreground and backdrop in one stacking context across SVG renderers.
      const content = backdrop.parentElement
      if (!content) return
      const scene = doc.createElement('div')
      scene.style.cssText = 'position:relative;isolation:isolate;width:100%;height:100%'
      content.replaceWith(scene)
      scene.append(backdrop, content)
    },
  })
  if (privateMediaFound || !target.isConnected || target.closest(privateContent)
    || captureContext(target, markedOnly) !== context) return
  const paint = canvas.getContext('2d')
  if (!paint || !canvas.width || !canvas.height) return

  const scaleX = canvas.width / area.width
  const scaleY = canvas.height / area.height
  const width = (right - left) * scaleX
  const height = (bottom - top) * scaleY
  const inset = Math.min(1.5, width / 4, height / 4)
  paint.strokeStyle = '#006fea'
  paint.lineWidth = inset * 2
  paint.strokeRect(left * scaleX + inset, top * scaleY + inset, width - inset * 2, height - inset * 2)

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/png'))
}

export async function captureFeedbackScreenshot(target: Element, scope: FeedbackWidgetProps['screenshotScope'] = 'parent'): Promise<Blob | undefined> {
  let deadline: number | undefined
  try {
    return await Promise.race([
      renderScreenshot(target, scope === 'marked'),
      new Promise<undefined>((resolve) => { deadline = window.setTimeout(resolve, captureDeadline) }),
    ])
  } catch {
    // Capture is optional and its failure must leave the comment submittable.
    return undefined
  } finally {
    window.clearTimeout(deadline)
  }
}
