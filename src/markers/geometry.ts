import { detectOverflow } from '@floating-ui/dom'
import type { Middleware } from '@floating-ui/dom'

export function observeHostMutations(
  document: Document,
  widgetRoot: HTMLElement | undefined,
  update: () => void,
): MutationObserver {
  const observer = new MutationObserver((records) => {
    if (records.some((record) => {
      if (widgetRoot?.contains(record.target)) return false
      if (record.type !== 'childList') return true
      return [...record.addedNodes, ...record.removedNodes].some((node) => node !== widgetRoot)
    })) update()
  })
  observer.observe(document.documentElement, {
    attributes: true, childList: true, characterData: true, subtree: true,
  })
  return observer
}

export function referenceBounds(element: Element): DOMRect | null {
  const view = element.ownerDocument.defaultView
  if (!element.isConnected || !view) return null

  if (element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) {
    return null
  }
  const style = view.getComputedStyle(element)
  if (style.visibility === 'hidden' || style.visibility === 'collapse') return null

  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 ? rect : null
}

export function viewportBounds(view: Window): DOMRect {
  const viewport = view.visualViewport
  const root = view.document.documentElement
  return new DOMRect(
    viewport?.offsetLeft ?? 0,
    viewport?.offsetTop ?? 0,
    viewport?.width ?? (root.clientWidth || view.innerWidth),
    viewport?.height ?? (root.clientHeight || view.innerHeight),
  )
}

export const referenceClipping: Middleware = {
  name: 'referenceClipping',
  async fn(state) {
    const element = state.elements.reference
    if (!(element instanceof Element)) return {}

    const bounds = referenceBounds(element)
    const view = element.ownerDocument.defaultView
    if (!bounds || !view) return { data: { visibleBounds: null } }

    const clip = await detectOverflow(state, {
      elementContext: 'reference',
      rootBoundary: viewportBounds(view),
    })
    const left = bounds.left + Math.max(0, clip.left)
    const top = bounds.top + Math.max(0, clip.top)
    const right = bounds.right - Math.max(0, clip.right)
    const bottom = bounds.bottom - Math.max(0, clip.bottom)
    const visibleBounds = right > left && bottom > top
      ? new DOMRect(left, top, right - left, bottom - top)
      : null
    return { data: { visibleBounds } }
  },
}
