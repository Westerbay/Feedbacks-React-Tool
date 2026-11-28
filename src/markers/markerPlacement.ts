export const markerSize = 44

interface Point {
  x: number
  y: number
}

export interface MarkerPlacement extends Point {
  displaced: boolean
}

function hitbox({ x, y }: Point): DOMRect {
  return new DOMRect(x, y, markerSize, markerSize)
}

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

function nearestAvailable(origin: Point, viewport: DOMRect, occupied: DOMRect[]): Point | undefined {
  const maxX = viewport.right - markerSize
  const maxY = viewport.bottom - markerSize
  const xOptions = new Set([origin.x])
  const yOptions = new Set([origin.y])
  for (const obstacle of occupied) {
    xOptions.add(obstacle.left - markerSize)
    xOptions.add(obstacle.right)
    yOptions.add(obstacle.top - markerSize)
    yOptions.add(obstacle.bottom)
  }

  const xPositions = [...xOptions]
    .filter((x) => x >= viewport.left && x <= maxX)
    .sort((a, b) => Math.abs(a - origin.x) - Math.abs(b - origin.x) || a - b)
  const yPositions = [...yOptions]
    .filter((y) => y >= viewport.top && y <= maxY)
    .sort((a, b) => Math.abs(a - origin.y) - Math.abs(b - origin.y) || a - b)

  let best: Point | undefined
  let distance = Infinity
  // The nearest free position lies on an obstacle edge or shares a coordinate
  // with the preferred position. Each candidate row only needs its nearest free x.
  for (const y of yPositions) {
    const verticalDistance = (y - origin.y) ** 2
    if (verticalDistance >= distance) break
    const rowObstacles = occupied.filter((rect) => rect.top < y + markerSize && rect.bottom > y)
    const x = xPositions.find((x) => rowObstacles.every((rect) =>
      x >= rect.right || x + markerSize <= rect.left,
    ))
    if (x === undefined) continue

    const squaredDistance = verticalDistance + (x - origin.x) ** 2
    if (squaredDistance < distance) {
      distance = squaredDistance
      best = { x, y }
    }
  }
  return best
}

export function placeMarkers(bounds: readonly DOMRect[], viewport: DOMRect, launcher?: DOMRect): MarkerPlacement[] {
  const reserved = launcher && launcher.width > 0 && launcher.height > 0 ? [launcher] : []
  const occupied = [...reserved]
  const collisions: number[] = []
  const placements = bounds.map((target, index) => {
    const origin = {
      x: Math.max(viewport.left, Math.min(target.right - markerSize, viewport.right - markerSize)),
      y: Math.max(viewport.top, Math.min(target.top, viewport.bottom - markerSize)),
    }
    const defaultBox = hitbox(origin)
    if (occupied.some((rect) => overlaps(rect, defaultBox))) collisions.push(index)
    else occupied.push(defaultBox)
    return { ...origin, displaced: false }
  })

  for (const index of collisions) {
    const origin = placements[index]
    // A fully occupied viewport still permits keyboard access to each marker.
    const position = nearestAvailable(origin, viewport, occupied)
      ?? nearestAvailable(origin, viewport, reserved)
      ?? origin
    placements[index] = { ...position, displaced: position.x !== origin.x || position.y !== origin.y }
    occupied.push(hitbox(position))
  }
  return placements
}
