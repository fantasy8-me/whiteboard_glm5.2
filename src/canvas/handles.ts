import type { WhiteboardElement } from '../collab/elements'
import { elementBounds } from './hitTest'

export type HandleId =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'p1'
  | 'p2'

export interface Handle {
  id: HandleId
  x: number
  y: number
}

/** Handle positions (world coords) for an element. Lines get 2 endpoints. */
export function getHandles(el: WhiteboardElement): Handle[] {
  if ('x1' in el) {
    return [
      { id: 'p1', x: el.x1, y: el.y1 },
      { id: 'p2', x: el.x2, y: el.y2 },
    ]
  }
  const b = elementBounds(el)
  const { x, y, width: w, height: h } = b
  return [
    { id: 'nw', x, y },
    { id: 'n', x: x + w / 2, y },
    { id: 'ne', x: x + w, y },
    { id: 'e', x: x + w, y: y + h / 2 },
    { id: 'se', x: x + w, y: y + h },
    { id: 's', x: x + w / 2, y: y + h },
    { id: 'sw', x, y: y + h },
    { id: 'w', x, y: y + h / 2 },
  ]
}

/** Returns the handle under the point within `tolerance` (world units), or null. */
export function hitTestHandle(
  el: WhiteboardElement,
  point: { x: number; y: number },
  tolerance: number,
): HandleId | null {
  for (const h of getHandles(el)) {
    if (Math.abs(h.x - point.x) <= tolerance && Math.abs(h.y - point.y) <= tolerance) {
      return h.id
    }
  }
  return null
}

/**
 * Compute the geometry patch to apply when resizing `original` via `handle` to
 * the given world point. Width/height clamp at 1 to avoid negatives.
 */
export function resizePatch(
  original: WhiteboardElement,
  handle: HandleId,
  world: { x: number; y: number },
): Partial<WhiteboardElement> {
  if ('x1' in original) {
    if (handle === 'p1') return { x1: world.x, y1: world.y }
    if (handle === 'p2') return { x2: world.x, y2: world.y }
    return {}
  }
  if (original.type === 'freehand') {
    const b = elementBounds(original)
    const { x, y, width: w, height: h } = b
    if (w === 0 || h === 0) return {}
    const right = x + w
    const bottom = y + h
    let nx = x
    let ny = y
    let nright = right
    let nbottom = bottom
    if (handle.includes('w')) nx = world.x
    if (handle.includes('e')) nright = world.x
    if (handle.includes('n')) ny = world.y
    if (handle.includes('s')) nbottom = world.y
    if (nright <= nx) nright = nx + 1
    if (nbottom <= ny) nbottom = ny + 1
    const nw = nright - nx
    const nh = nbottom - ny
    // Scale all points from old bbox to new bbox.
    const scaledPoints = original.points.map((v, i) => {
      if (i % 2 === 0) {
        return nx + ((v - x) / w) * nw
      } else {
        return ny + ((v - y) / h) * nh
      }
    })
    // Scale strokeWidth proportionally to the geometry change.
    const swScale = (nw / w + nh / h) / 2
    return {
      points: scaledPoints,
      strokeWidth: original.strokeWidth * swScale,
    } as Partial<WhiteboardElement>
  }
  const { x, y, width: w, height: h } = original
  const right = x + w
  const bottom = y + h
  let nx = x
  let ny = y
  let nright = right
  let nbottom = bottom
  if (handle.includes('w')) nx = world.x
  if (handle.includes('e')) nright = world.x
  if (handle.includes('n')) ny = world.y
  if (handle.includes('s')) nbottom = world.y
  // Clamp so width/height stay positive.
  if (nright <= nx) nright = nx + 1
  if (nbottom <= ny) nbottom = ny + 1
  const width = nright - nx
  const height = nbottom - ny
  const patch: Record<string, number> = {
    x: nx,
    y: ny,
    width,
    height,
  }
  // Resizing a text element scales its font size with the height.
  if (original.type === 'text' && original.height > 0) {
    patch.fontSize = (original.fontSize * height) / original.height
  }
  return patch as Partial<WhiteboardElement>
}
