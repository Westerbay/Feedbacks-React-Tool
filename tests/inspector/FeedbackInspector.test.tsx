import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackInspector } from '../../src/inspector/FeedbackInspector.js'

let hitElements: Element[]
let button: HTMLButtonElement
let icon: SVGElement
let link: HTMLAnchorElement
let widgetRoot: HTMLDivElement

beforeEach(() => {
  document.body.innerHTML = `
    <button id="pay"><svg><path /></svg></button>
    <a href="#next" data-feedback-id="continue">Suite</a>
    <a href="#hidden" data-feedback-id="hidden" style="visibility:hidden">Masqué</a>
    <div id="widget-root"></div>
  `
  button = document.querySelector('button')!
  icon = document.querySelector('path')!
  link = document.querySelector('a')!
  widgetRoot = document.querySelector('#widget-root')!
  for (const [element, bounds] of [
    [button, new DOMRect(20, 30, 80, 40)],
    [icon, new DOMRect(25, 35, 16, 16)],
    [link, new DOMRect(120, 30, 30, 20)],
    [document.querySelector('[data-feedback-id="hidden"]')!, new DOMRect(70, 70, 30, 20)],
  ] as const) {
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(bounds)
  }
  hitElements = [icon, button]
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    pointerId: number
    pointerType: string
    isPrimary: boolean
    constructor(type: string, options: PointerEventInit = {}) {
      super(type, options)
      this.pointerId = options.pointerId ?? 1
      this.pointerType = options.pointerType ?? 'mouse'
      this.isPrimary = options.isPrimary ?? true
    }
  })
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true,
    value: () => hitElements,
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'elementsFromPoint')
  document.body.replaceChildren()
})

function setup() {
  const onSelect = vi.fn()
  const onExit = vi.fn()
  const { unmount } = render(
    <FeedbackInspector widgetRoot={widgetRoot} onSelect={onSelect} onExit={onExit} />,
    { container: widgetRoot },
  )
  const surface = screen.getByRole('group', { name: /Sélectionner un élément/ })
  hitElements.unshift(surface, widgetRoot)
  return { surface, onSelect, onExit, unmount }
}

describe('FeedbackInspector', () => {
  it('outlines and picks the normalized button behind the shield', () => {
    const hostClick = vi.fn()
    button.addEventListener('click', hostClick)
    const { surface, onSelect, unmount } = setup()
    const location = { clientX: 27, clientY: 38 }
    fireEvent.pointerMove(surface, location)

    const outline = widgetRoot.querySelector<HTMLElement>('.rfw-inspector-outline')
    expect(outline?.style.left).toBe('20px')
    expect(outline?.style.width).toBe('80px')
    expect(outline?.style.pointerEvents).toBe('none')

    fireEvent.pointerDown(surface, location)
    fireEvent.click(surface, location)
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({
      element: button,
      target: { kind: 'dom-id', value: 'pay' },
      bounds: { x: 20, y: 30, width: 80, height: 40 },
    })
    expect(hostClick).not.toHaveBeenCalled()

    unmount()
    fireEvent.click(button)
    expect(hostClick).toHaveBeenCalledOnce()
  })

  it('focuses the surface and traverses unique visible targets in DOM order', () => {
    const { surface, onSelect, onExit } = setup()
    expect(document.activeElement).toBe(surface)

    fireEvent.keyDown(surface, { key: 'Enter' })
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.keyDown(surface, { key: 'ArrowDown' })
    expect(screen.getByRole('status').textContent).toBe('Cible 1 sur 2, pay')
    expect(widgetRoot.querySelector<HTMLElement>('.rfw-inspector-outline')?.style.left).toBe('20px')
    fireEvent.keyDown(surface, { key: 'ArrowDown' })
    expect(widgetRoot.querySelector<HTMLElement>('.rfw-inspector-outline')?.style.left).toBe('120px')
    fireEvent.keyDown(surface, { key: 'ArrowUp' })
    fireEvent.keyDown(surface, { key: 'ArrowDown' })
    fireEvent.keyDown(surface, { key: 'ArrowDown' })
    fireEvent.keyDown(surface, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({
      element: link,
      target: { kind: 'feedback-id', value: 'continue' },
    }))
    fireEvent.keyDown(surface, { key: 'Escape' })
    expect(onExit).toHaveBeenCalledOnce()
  })

  it('routes touch drags to the container underneath and selects only on a tap', () => {
    const { surface, onSelect } = setup()
    const scroller = document.createElement('div')
    scroller.style.overflowY = 'auto'
    const scrollBy = vi.fn((options?: ScrollToOptions | number) => {
      if (typeof options === 'object') scroller.scrollTop += options.top ?? 0
    })
    scroller.scrollBy = scrollBy
    scroller.append(button)
    document.body.append(scroller)

    const touch = { pointerType: 'touch', clientX: 27, clientY: 38 }
    fireEvent.pointerDown(surface, touch)
    expect(widgetRoot.querySelector('.rfw-inspector-outline')).toBeNull()
    fireEvent.pointerMove(surface, { ...touch, clientY: 14 })
    fireEvent.click(surface, { clientX: 27, clientY: 14 })
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 24, behavior: 'instant' })
    expect(scroller.scrollTop).toBe(24)
    expect(onSelect).not.toHaveBeenCalled()

    fireEvent.pointerDown(surface, touch)
    fireEvent.pointerCancel(surface, touch)
    fireEvent.click(surface, touch)
    expect(onSelect).not.toHaveBeenCalled()

    fireEvent.pointerDown(surface, touch)
    fireEvent.click(surface, touch)
    expect(onSelect).toHaveBeenCalledOnce()
  })
})
