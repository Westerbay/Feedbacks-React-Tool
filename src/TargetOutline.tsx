type OutlineBounds = Pick<DOMRectReadOnly, 'x' | 'y' | 'width' | 'height'>

export function TargetOutline({ bounds }: { bounds: OutlineBounds }) {
  return (
    <div
      className="rfw-inspector-outline"
      aria-hidden="true"
      style={{
        position: 'fixed', zIndex: 1, pointerEvents: 'none',
        left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height,
      }}
    />
  )
}
