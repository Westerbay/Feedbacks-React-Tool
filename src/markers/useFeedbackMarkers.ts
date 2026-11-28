import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { Feedback } from '../contracts.js'
import { useMarkerGroups } from './useMarkerGroups.js'

export interface FeedbackMarkersProps {
  widgetRoot: HTMLElement
  pageKey: string
  feedbacks: readonly Feedback[]
  onComment?: (element: Element) => void
  fallbackFocus?: HTMLElement | null
}

export function useFeedbackMarkers({
  widgetRoot, pageKey, feedbacks, onComment, fallbackFocus,
}: FeedbackMarkersProps) {
  const markers = useMarkerGroups(widgetRoot, pageKey, feedbacks, fallbackFocus)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [focusedId, setFocusedId] = useState<number | null>(null)
  const [hoveredId, setHoveredId] = useState<number | null>(null)
  const active = markers.find(({ id }) => id === selectedId)
  const pointedId = hoveredId ?? focusedId ?? selectedId
  const highlighted = markers.find(({ id, displaced }) => displaced && id === pointedId)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const readerId = useId()
  useEffect(() => {
    if (selectedId === null || active) return
    setSelectedId(null)
    if (widgetRoot.ownerDocument.activeElement === widgetRoot.ownerDocument.body) {
      fallbackFocus?.focus({ preventScroll: true })
    }
  }, [active, fallbackFocus, selectedId, widgetRoot])

  function closeReader() {
    setSelectedId(null)
    const focus = trigger.current?.isConnected ? trigger.current : fallbackFocus
    focus?.focus({ preventScroll: true })
  }

  function handleEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !active) return
    event.preventDefault()
    event.stopPropagation()
    closeReader()
  }

  function toggleReader(id: number, button: HTMLButtonElement) {
    if (selectedId === id) {
      closeReader()
    } else {
      trigger.current = button
      setSelectedId(id)
    }
  }

  function hoverMarker(id: number, event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === 'mouse') setHoveredId(id)
  }

  function commentOnActiveTarget() {
    if (!active) return
    closeReader()
    if (active.element.isConnected) onComment?.(active.element)
  }

  return {
    markers, active, highlighted, readerId, trigger, selectedId, focusedId,
    setFocusedId, setHoveredId, hoverMarker, toggleReader, closeReader, handleEscape, commentOnActiveTarget,
  }
}
