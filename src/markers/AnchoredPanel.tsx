import type { Placement } from '@floating-ui/dom'
import type { HTMLAttributes } from 'react'
import { TargetOutline } from '../TargetOutline.js'
import { useAnchoredPanel } from './useAnchoredPanel.js'

interface AnchoredPanelProps extends HTMLAttributes<HTMLDivElement> {
  reference: Element | null
  widgetRoot?: HTMLElement
  placement?: Placement
  highlightReference?: boolean
}

export function AnchoredPanel({
  reference, widgetRoot, placement = 'bottom-end', highlightReference, className, style, ...props
}: AnchoredPanelProps) {
  const { panelRef, position } = useAnchoredPanel({ reference, widgetRoot, placement, highlightReference })
  const panelClassName = [
    'rfw-anchored-panel', !position && 'rfw-anchored-panel--detached', className,
  ].filter(Boolean).join(' ')

  return (
    <>
      {position?.outline && <TargetOutline bounds={position.outline} />}
      <div
        {...props}
        className={panelClassName}
        ref={panelRef}
        style={{
          ...style,
          position: 'fixed',
          left: position ? position.x : '50%',
          top: position ? position.y : '50%',
          transform: position ? undefined : 'translate(-50%, -50%)',
        }}
      />
    </>
  )
}
