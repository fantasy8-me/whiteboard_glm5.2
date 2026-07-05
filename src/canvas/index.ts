// Canvas rendering engine: viewport (pan/zoom), world<->screen transforms,
// the requestAnimationFrame render loop, and element drawing.
export { CanvasEngine, type WorldRenderer } from './engine'
export { simplifyPoints } from './simplify'
export { drawEraserCursor } from './elementRenderer'
export {
  createViewport,
  screenToWorld,
  worldToScreen,
  zoomAt,
  clampZoom,
  MIN_ZOOM,
  MAX_ZOOM,
  type Viewport,
} from './viewport'
