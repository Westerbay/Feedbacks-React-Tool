import { TargetOutline } from '../TargetOutline.js'
import { WidgetIcon } from '../WidgetIcon.js'
import { AnchoredPanel } from './AnchoredPanel.js'
import { markerSize } from './markerPlacement.js'
import { useFeedbackMarkers } from './useFeedbackMarkers.js'
import type { FeedbackMarkersProps } from './useFeedbackMarkers.js'

export function FeedbackMarkers(props: FeedbackMarkersProps) {
  const {
    markers, active, highlighted, readerId, trigger, selectedId, focusedId,
    setFocusedId, setHoveredId, hoverMarker, toggleReader, closeReader, handleEscape, commentOnActiveTarget,
  } = useFeedbackMarkers(props)
  const isThread = (active?.comments.length ?? 0) > 1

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
            onPointerEnter={(event) => hoverMarker(id, event)}
            onPointerLeave={() => setHoveredId(null)}
            onKeyDown={isOpen ? handleEscape : undefined}
            onClick={(event) => toggleReader(id, event.currentTarget)}
          >
            <span className="rfw-marker-badge" aria-hidden="true">{comments.length}</span>
          </button>
        )
      })}
      {active && (
        <AnchoredPanel
          key={active.id}
          reference={trigger.current}
          widgetRoot={props.widgetRoot}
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
              {props.onComment && (
                <button
                  type="button"
                  className="rfw-icon-action"
                  aria-label="Commenter cet élément"
                  title="Commenter cet élément"
                  onClick={commentOnActiveTarget}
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
