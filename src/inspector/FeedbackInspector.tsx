import { autoUpdate } from '@floating-ui/dom'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import type { FeedbackDraft } from '../contracts.js'
import { TargetOutline } from '../TargetOutline.js'
import { captureBounds, captureSelection, normalizeTarget } from '../targets/index.js'
import type { TargetSelection } from '../targets/index.js'
import { scrollPage } from './scrollPage.js'

type Bounds = FeedbackDraft['bounds']
interface Point {
  x: number
  y: number
}
interface Gesture {
  pointerId: number
  origin: Point
  previous: Point
  underneath: Element | null
  moved: boolean
}

interface FeedbackInspectorProps {
  widgetRoot: HTMLElement
  focusOnMount?: boolean
  onSelect: (selection: TargetSelection) => void
  onExit: () => void
}

const dragThreshold = 8

function elementAt(widgetRoot: HTMLElement, { x, y }: Point): Element | null {
  const document = widgetRoot.ownerDocument
  return document.elementsFromPoint(x, y).find(
    (element) => document.body.contains(element) && !widgetRoot.contains(element),
  ) ?? null
}

function keyboardCandidates(widgetRoot: HTMLElement): Element[] {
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
    if (widgetRoot.contains(element) || !visible(element)) continue
    const target = normalizeTarget(element, widgetRoot)
    if (target && !candidates.has(target) && (target === element || visible(target))) candidates.add(target)
  }
  return [...candidates].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
}

type SelectionKey = 'ArrowUp' | 'ArrowDown' | 'Enter'

interface KeyboardBatch {
  keys: SelectionKey[]
  observer?: IntersectionObserver
}

function observeVisibleTargets(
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

function clearKeyboardBatch(batch: { current: KeyboardBatch | null }) {
  batch.current?.observer?.disconnect()
  batch.current = null
}

function describeTarget(element: Element): string {
  const label = element.getAttribute('aria-label')?.trim()
    || element.getAttribute('title')?.trim()
    || element.getAttribute('alt')?.trim()
    || element.textContent?.trim().replace(/\s+/g, ' ')
    || element.id
    || element.localName
  return label.length > 80 ? `${label.slice(0, 79)}…` : label
}

export function FeedbackInspector({ widgetRoot, focusOnMount = true, onSelect, onExit }: FeedbackInspectorProps) {
  const surface = useRef<HTMLDivElement>(null)
  const point = useRef<Point | null>(null)
  const current = useRef<Element | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const keyboardBatch = useRef<KeyboardBatch | null>(null)
  const [outline, setOutline] = useState<{ element: Element; bounds: Bounds } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const outlinedElement = outline?.element

  function showTarget(element: Element | null) {
    current.current = element
    setOutline(element?.isConnected ? { element, bounds: captureBounds(element) } : null)
  }

  function select(element: Element) {
    const selection = captureSelection(element, widgetRoot)
    if (selection) onSelect(selection)
  }

  useEffect(() => {
    const node = surface.current
    const window = widgetRoot.ownerDocument.defaultView
    if (!node || !window) return

    if (focusOnMount) node.focus({ preventScroll: true })
    let frame = 0
    const refresh = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const underneath = point.current && elementAt(widgetRoot, point.current)
        showTarget(point.current
          ? underneath && normalizeTarget(underneath, widgetRoot)
          : current.current?.isConnected ? current.current : null)
      })
    }
    const wheel = (event: WheelEvent) => {
      if (!event.cancelable || event.ctrlKey) return
      const underneath = elementAt(widgetRoot, { x: event.clientX, y: event.clientY })
      if (!underneath) return
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
      const horizontal = event.shiftKey && !event.deltaX
      event.preventDefault()
      scrollPage(underneath, scale * (horizontal ? event.deltaY : event.deltaX), horizontal ? 0 : scale * event.deltaY)
      refresh()
    }

    node.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('scroll', refresh, true)
    window.addEventListener('resize', refresh)
    return () => {
      clearKeyboardBatch(keyboardBatch)
      node.removeEventListener('wheel', wheel)
      window.removeEventListener('scroll', refresh, true)
      window.removeEventListener('resize', refresh)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [widgetRoot, focusOnMount])

  useEffect(() => {
    const node = surface.current
    if (!node || !outlinedElement) return
    return autoUpdate(outlinedElement, node, () => {
      if (current.current === outlinedElement) showTarget(outlinedElement)
    }, { ancestorScroll: false, ancestorResize: false })
  }, [outlinedElement])

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) {
      gesture.current = null
      return
    }
    clearKeyboardBatch(keyboardBatch)
    const location = { x: event.clientX, y: event.clientY }
    gesture.current = {
      pointerId: event.pointerId,
      origin: location,
      previous: location,
      underneath: elementAt(widgetRoot, location),
      moved: false,
    }
    setAnnouncement('')
    event.currentTarget.setPointerCapture?.(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    if (event.pointerType === 'touch') {
      point.current = null
      showTarget(null)
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const location = { x: event.clientX, y: event.clientY }
    const active = gesture.current
    if (active?.pointerId === event.pointerId) {
      if (Math.hypot(location.x - active.origin.x, location.y - active.origin.y) > dragThreshold) {
        active.moved = true
      }
      if (event.pointerType === 'touch' && active.moved && active.underneath) {
        scrollPage(active.underneath, active.previous.x - location.x, active.previous.y - location.y)
        active.previous = location
      }
    }
    if (event.pointerType === 'touch') return
    clearKeyboardBatch(keyboardBatch)
    setAnnouncement('')
    point.current = location
    const underneath = elementAt(widgetRoot, location)
    showTarget(underneath && normalizeTarget(underneath, widgetRoot))
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    const active = gesture.current
    gesture.current = null
    if (!active || active.moved) return
    const location = { x: event.clientX, y: event.clientY }
    if (Math.hypot(location.x - active.origin.x, location.y - active.origin.y) > dragThreshold) return
    const underneath = elementAt(widgetRoot, location)
    const target = underneath && normalizeTarget(underneath, widgetRoot)
    if (target) select(target)
  }

  function applyKeyboardInput(key: SelectionKey, targets: Element[]) {
    const index = current.current ? targets.indexOf(current.current) : -1
    if (key === 'Enter') {
      const target = targets[index]
      if (target) {
        select(target)
        return true
      }
      return false
    }

    const next = key === 'ArrowDown'
      ? Math.min(index + 1, targets.length - 1)
      : index < 0 ? targets.length - 1 : Math.max(0, index - 1)
    const target = targets[next] ?? null
    showTarget(target)
    setAnnouncement(target ? `Cible ${next + 1} sur ${targets.length}, ${describeTarget(target)}` : 'Aucun élément visible')
    return false
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const { key } = event
    if (key !== 'Escape' && key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'Enter') return
    event.preventDefault()
    event.stopPropagation()
    if (key === 'Escape') {
      clearKeyboardBatch(keyboardBatch)
      onExit()
      return
    }

    point.current = null
    if (keyboardBatch.current) {
      // Replay rapid key presses in order when the browser returns the visibility snapshot.
      keyboardBatch.current.keys.push(key)
      return
    }
    if (key === 'Enter' && !current.current) return

    const batch: KeyboardBatch = { keys: [key] }
    keyboardBatch.current = batch
    batch.observer = observeVisibleTargets(widgetRoot, keyboardCandidates(widgetRoot), (targets) => {
      if (keyboardBatch.current !== batch) return
      keyboardBatch.current = null
      for (const command of batch.keys) {
        if (applyKeyboardInput(command, targets)) break
      }
    })
  }

  return <>
    <div
      ref={surface}
      className="rfw-inspector"
      role="group"
      aria-label="Sélectionner un élément. Flèches pour parcourir, Entrée pour choisir, Échap pour quitter."
      tabIndex={0}
      style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'auto', touchAction: 'pinch-zoom' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerCancel={() => { gesture.current = null }}
      onPointerLeave={() => {
        if (!point.current) return
        point.current = null
        showTarget(null)
      }}
      onClick={handleClick}
      onContextMenu={(event) => { event.preventDefault(); event.stopPropagation() }}
      onKeyDown={handleKeyDown}
    />
    <div className="rfw-sr-only" role="status">{announcement}</div>
    {outline && <TargetOutline bounds={outline.bounds} />}
  </>
}
