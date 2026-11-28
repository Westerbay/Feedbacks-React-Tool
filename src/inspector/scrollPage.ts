const scrollableOverflow = /^(auto|scroll|overlay)$/
const stopsScrollChaining = /^(contain|none)$/

function remainingDelta(delta: number, consumed: number, overscrollBehavior: string): number {
  if (stopsScrollChaining.test(overscrollBehavior)) return 0
  return delta > 0 ? Math.max(0, delta - consumed) : Math.min(0, delta - consumed)
}

export function scrollPage(start: Element, x: number, y: number): void {
  const document = start.ownerDocument
  const root = document.scrollingElement
  const window = document.defaultView
  if (!window) return

  for (let element: Element | null = start; element && (x || y); element = element.parentElement) {
    const style = window.getComputedStyle(element)
    const scrollX = x !== 0 && (element === root || scrollableOverflow.test(style.overflowX))
    const scrollY = y !== 0 && (element === root || scrollableOverflow.test(style.overflowY))
    if (!scrollX && !scrollY) continue

    const beforeX = element.scrollLeft
    const beforeY = element.scrollTop
    element.scrollBy({
      left: scrollX ? x : undefined,
      top: scrollY ? y : undefined,
      behavior: 'instant',
    })
    if (scrollX) x = remainingDelta(x, element.scrollLeft - beforeX, style.overscrollBehaviorX)
    if (scrollY) y = remainingDelta(y, element.scrollTop - beforeY, style.overscrollBehaviorY)
  }
}
