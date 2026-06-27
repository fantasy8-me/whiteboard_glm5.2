// Viewport describes the camera onto the infinite world canvas.
// Transform model (screen = world * zoom + offset):
//   screenX = worldX * zoom + offsetX
//   screenY = worldY * zoom + offsetY
//
// All element geometry is stored in world coordinates; the viewport is the
// only thing that maps world <-> screen for rendering and hit-testing.

export interface Viewport {
  zoom: number
  offsetX: number
  offsetY: number
}

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 10

export function createViewport(): Viewport {
  return { zoom: 1, offsetX: 0, offsetY: 0 }
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

/** Convert a screen (CSS pixel) point to world coordinates. */
export function screenToWorld(
  screen: { x: number; y: number },
  vp: Viewport,
): { x: number; y: number } {
  return {
    x: (screen.x - vp.offsetX) / vp.zoom,
    y: (screen.y - vp.offsetY) / vp.zoom,
  }
}

/** Convert a world point to screen (CSS pixel) coordinates. */
export function worldToScreen(
  world: { x: number; y: number },
  vp: Viewport,
): { x: number; y: number } {
  return {
    x: world.x * vp.zoom + vp.offsetX,
    y: world.y * vp.zoom + vp.offsetY,
  }
}

/**
 * Zoom around a fixed screen anchor so the world point under the cursor stays
 * put. Returns a new viewport (immutable) so React/render code can compare.
 */
export function zoomAt(
  anchor: { x: number; y: number },
  nextZoom: number,
  vp: Viewport,
): Viewport {
  const zoom = clampZoom(nextZoom)
  // world = (anchor - offset) / zoom_old  =>  offset = anchor - world * zoom_new
  const worldX = (anchor.x - vp.offsetX) / vp.zoom
  const worldY = (anchor.y - vp.offsetY) / vp.zoom
  return {
    zoom,
    offsetX: anchor.x - worldX * zoom,
    offsetY: anchor.y - worldY * zoom,
  }
}
