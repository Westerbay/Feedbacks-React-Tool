import { TargetOutline } from '../TargetOutline.js'
import { useFeedbackInspector } from './useFeedbackInspector.js'
import type { FeedbackInspectorProps } from './useFeedbackInspector.js'

export function FeedbackInspector(props: FeedbackInspectorProps) {
  const {
    surface, announcement, outline,
    handlePointerDown, handlePointerMove, handlePointerCancel, handlePointerLeave,
    handleClick, handleContextMenu, handleKeyDown,
  } = useFeedbackInspector(props)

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
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
    />
    <div className="rfw-sr-only" role="status">{announcement}</div>
    {outline && <TargetOutline bounds={outline.bounds} />}
  </>
}
