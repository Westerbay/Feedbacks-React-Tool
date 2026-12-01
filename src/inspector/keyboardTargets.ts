import { captureBounds, normalizeTarget } from '../targets/index.js'

export function keyboardCandidates(widgetRoot: HTMLElement): Element[] {
  const document = widgetRoot.ownerDocument
  const window = document.defaultView
  if (!window) return []

  const visible = (element: Element) => {
    const { x, y, width, height } = captureBounds(element)
    if (
      width <= 0 || height <= 0 || x >= window.innerWidth || y >= window.innerHeight ||
      x + width <= 0 || y + height <= 0
    ) return false

    return window.getComputedStyle(element).visibility === 'visible' &&
      element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
  }

  const candidates = new Set<Element>()
  for (const element of document.body.querySelectorAll('*')) {
    if (widgetRoot.contains(element) || element.closest('[inert]') || !visible(element)) continue
    const target = normalizeTarget(element, widgetRoot)
    if (target && !candidates.has(target) && (target === element || visible(target))) candidates.add(target)
  }
  return [...candidates].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
}

export function observeVisibleTargets(
  widgetRoot: HTMLElement,
  targets: Element[],
  onReady: (visible: Element[]) => void,
): IntersectionObserver | undefined {
  const Observer = widgetRoot.ownerDocument.defaultView?.IntersectionObserver
  if (!Observer || !targets.length) {
    onReady(targets)
    return
  }

  // Let the browser apply clipping using each target’s actual containing block.
  const intersections = new Map<Element, boolean>()
  const observer = new Observer((entries) => {
    for (const { target, intersectionRect } of entries) {
      intersections.set(target, intersectionRect.width > 0 && intersectionRect.height > 0)
    }
    if (intersections.size < targets.length) return

    observer.disconnect()
    onReady(targets.filter((target) => intersections.get(target) && target.isConnected))
  })
  for (const target of targets) observer.observe(target)
  return observer
}

export function describeTarget(element: Element): string {
  const label = element.getAttribute('aria-label')?.trim()
    || element.getAttribute('title')?.trim()
    || element.getAttribute('alt')?.trim()
    || element.textContent?.trim().replace(/\s+/g, ' ')
    || element.id
    || element.localName
  return label.length > 80 ? `${label.slice(0, 79)}…` : label
}
