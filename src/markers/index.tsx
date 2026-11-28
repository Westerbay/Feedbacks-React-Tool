import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Feedback } from '../contracts.js'
import { TargetOutline } from '../TargetOutline.js'
import { WidgetIcon } from '../WidgetIcon.js'
import { AnchoredPanel } from './AnchoredPanel.js'
import { markerSize } from './markerPlacement.js'
import { useMarkerGroups } from './useMarkerGroups.js'

interface FeedbackMarkersProps {
  widgetRoot: HTMLElement
  pageKey: string
  feedbacks: readonly Feedback[]
  onComment?: (element: Element) => void
  fallbackFocus?: HTMLElement | null
}

export function FeedbackMarkers({
  widgetRoot, pageKey, feedbacks, onComment, fallbackFocus,
}: FeedbackMarkersProps) {
  const markers = useMarkerGroups(widgetRoot, pageKey, feedbacks, fallbackFocus)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [focusedId, setFocusedId] = useState<number | null>(null)
  const [hoveredId, setHoveredId] = useState<number | null>(null)
  const active = markers.find(({ id }) => id === selectedId)
  const isThread = (active?.comments.length ?? 0) > 1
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

  return (
    <>
      {highlighted && (
        <TargetOutline bounds={highlighted.bounds} />
      )}
      {markers.map(({ id, x, y, comments }) => {
        const isOpen = id === selectedId
        return (
          <button
            key={id}
            type="button"
            className="rfw-marker"
            style={{
              position: 'fixed', left: x, top: y, width: markerSize, height: markerSize,
              zIndex: focusedId === id ? 4 : undefined,
            }}
            aria-label={comments.length === 1 ? '1 commentaire' : `${comments.length} commentaires`}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={isOpen ? readerId : undefined}
            onFocus={() => setFocusedId(id)}
            onBlur={() => setFocusedId(null)}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setHoveredId(id)
            }}
            onPointerLeave={() => setHoveredId(null)}
            onKeyDown={isOpen ? handleEscape : undefined}
            onClick={(event) => {
              if (isOpen) closeReader()
              else {
                trigger.current = event.currentTarget
                setSelectedId(id)
              }
            }}
          >
            <span className="rfw-marker-badge" aria-hidden="true">{comments.length}</span>
          </button>
        )
      })}
      {active && (
        <AnchoredPanel
          key={active.id}
          reference={trigger.current}
          widgetRoot={widgetRoot}
          className={isThread ? 'rfw-reader rfw-reader--thread' : 'rfw-reader'}
          id={readerId}
          aria-label="Commentaires"
          placement="left"
          role="dialog"
          onKeyDown={handleEscape}
        >
          <div className="rfw-reader-header">
            {isThread && <h2>{active.comments.length} commentaires</h2>}
            <div className="rfw-reader-actions">
              {onComment && (
                <button
                  type="button"
                  className="rfw-icon-action"
                  aria-label="Commenter cet élément"
                  title="Commenter cet élément"
                  onClick={() => {
                    closeReader()
                    if (active.element.isConnected) onComment(active.element)
                  }}
                >
                  <WidgetIcon name="reply" />
                </button>
              )}
              <button
                type="button"
                aria-label="Fermer les commentaires"
                title="Fermer les commentaires"
                className="rfw-icon-action"
                onClick={closeReader}
                autoFocus
              >
                <WidgetIcon name="close" />
              </button>
            </div>
          </div>
          <ul className="rfw-reader-list" role="list" aria-label="Messages" tabIndex={0}>
            {active.comments.map((comment, index) => (
              <li key={`${index}-${comment.id}`}>{comment.message}</li>
            ))}
          </ul>
        </AnchoredPanel>
      )}
    </>
  )
}
