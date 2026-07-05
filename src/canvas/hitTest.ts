import type { WhiteboardElement } from '../collab/elements'

export interface WorldRect {
  x: number
  y: number
  width: number
  height: number
}

export interface WorldPoint {
  x: number
  y: number
}

/** Bounding box of an element in world coordinates. */
export function elementBounds(el: WhiteboardElement): WorldRect {
  if ('x1' in el) {
    const x = Math.min(el.x1, el.x2)
    const y = Math.min(el.y1, el.y2)
    return {
      x,
      y,
      width: Math.abs(el.x2 - el.x1),
      height: Math.abs(el.y2 - el.y1),
    }
  }
  if (el.type === 'freehand') {
    const pts = el.points
    if (pts.length < 2) return { x: 0, y: 0, width: 0, height: 0 }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i])
      minY = Math.min(minY, pts[i + 1])
      maxX = Math.max(maxX, pts[i])
      maxY = Math.max(maxY, pts[i + 1])
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
  }
  return { x: el.x, y: el.y, width: el.width, height: el.height }
}

/**
 * Does the element contain the point? `tolerance` is a world-unit padding
 * (caller should pass ~screenPixels / zoom so hit areas stay visually constant).
 */
export function hitTestPoint(
  el: WhiteboardElement,
  p: WorldPoint,
  tolerance: number,
): boolean {
  if ('x1' in el) {
    return distToSegment(p, { x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 }) <= tolerance
  }
  if (el.type === 'ellipse') {
    const cx = el.x + el.width / 2
    const cy = el.y + el.height / 2
    const rx = el.width / 2
    const ry = el.height / 2
    if (rx === 0 || ry === 0) return false
    const nx = (p.x - cx) / rx
    const ny = (p.y - cy) / ry
    return nx * nx + ny * ny <= 1
  }
  if (el.type === 'diamond') {
    const cx = el.x + el.width / 2
    const cy = el.y + el.height / 2
    const rx = el.width / 2
    const ry = el.height / 2
    if (rx === 0 || ry === 0) return false
    return Math.abs(p.x - cx) / rx + Math.abs(p.y - cy) / ry <= 1
  }
  if (el.type === 'freehand') {
    const pts = el.points
    if (pts.length < 2) return false
    const tol = tolerance + el.strokeWidth / 2
    for (let i = 0; i < pts.length - 2; i += 2) {
      const a = { x: pts[i], y: pts[i + 1] }
      const b = { x: pts[i + 2], y: pts[i + 3] }
      if (distToSegment(p, a, b) <= tol) return true
    }
    return false
  }
  // rectangle / text: bbox (with tolerance)
  return (
    p.x >= el.x - tolerance &&
    p.x <= el.x + el.width + tolerance &&
    p.y >= el.y - tolerance &&
    p.y <= el.y + el.height + tolerance
  )
}

/** Topmost (last in array) element hit by the point, or null. */
export function hitTestTopmost(
  elements: WhiteboardElement[],
  p: WorldPoint,
  tolerance: number,
): WhiteboardElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTestPoint(elements[i], p, tolerance)) return elements[i]
  }
  return null
}

/** Does the element's bounding box intersect the given rectangle? */
export function intersectsRect(el: WhiteboardElement, r: WorldRect): boolean {
  const b = elementBounds(el)
  return (
    b.x < r.x + r.width &&
    b.x + b.width > r.x &&
    b.y < r.y + r.height &&
    b.y + b.height > r.y
  )
}

export function distToSegment(p: WorldPoint, a: WorldPoint, b: WorldPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}
