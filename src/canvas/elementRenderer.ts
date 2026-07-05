import type {
  FreehandElement,
  LineElement,
  ShapeElement,
  TextElement,
  WhiteboardElement,
} from '../collab/elements'
import { elementBounds, type WorldRect } from './hitTest'
import { getHandles } from './handles'
import { simplifyPoints } from './simplify'

/**
 * Draw a single element. The ctx already has the viewport transform applied,
 * so all coordinates are world units. Stroke widths are in world units so
 * lines scale with zoom.
 *
 * `zoom` is used to scale epsilon for RDP simplification so visual fidelity
 * stays consistent across zoom levels.
 */
export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: WhiteboardElement,
  zoom: number,
): void {
  ctx.save()
  ctx.lineWidth = el.strokeWidth
  ctx.strokeStyle = el.strokeColor
  ctx.fillStyle = el.type === 'freehand' ? 'transparent' : el.fillColor
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  if (el.type === 'freehand') {
    ctx.globalAlpha = el.opacity
  }

  switch (el.type) {
    case 'rectangle':
      drawRect(ctx, el)
      break
    case 'ellipse':
      drawEllipse(ctx, el)
      break
    case 'diamond':
      drawDiamond(ctx, el)
      break
    case 'line':
      drawLine(ctx, el)
      break
    case 'arrow':
      drawArrow(ctx, el)
      break
    case 'text':
      drawText(ctx, el)
      break
    case 'freehand':
      drawFreehand(ctx, el, zoom)
      break
  }
  ctx.restore()
}

function applyFill(ctx: CanvasRenderingContext2D, fill: string): boolean {
  if (fill && fill !== 'transparent') {
    ctx.fillStyle = fill
    return true
  }
  return false
}

function drawRect(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
): void {
  ctx.beginPath()
  ctx.rect(el.x, el.y, el.width, el.height)
  if (applyFill(ctx, el.fillColor)) ctx.fill()
  ctx.stroke()
}

function drawEllipse(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
): void {
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  const rx = el.width / 2
  const ry = el.height / 2
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  if (applyFill(ctx, el.fillColor)) ctx.fill()
  ctx.stroke()
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
): void {
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  ctx.beginPath()
  ctx.moveTo(cx, el.y)
  ctx.lineTo(el.x + el.width, cy)
  ctx.lineTo(cx, el.y + el.height)
  ctx.lineTo(el.x, cy)
  ctx.closePath()
  if (applyFill(ctx, el.fillColor)) ctx.fill()
  ctx.stroke()
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  el: LineElement,
): void {
  ctx.beginPath()
  ctx.moveTo(el.x1, el.y1)
  ctx.lineTo(el.x2, el.y2)
  ctx.stroke()
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  el: LineElement,
): void {
  const { x1, y1, x2, y2 } = el
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  // Arrowhead at the (x2,y2) end.
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const headLen = Math.max(10, el.strokeWidth * 4)
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6),
  )
  ctx.moveTo(x2, y2)
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6),
  )
  ctx.stroke()
}

function drawText(
  ctx: CanvasRenderingContext2D,
  el: TextElement,
): void {
  ctx.fillStyle = el.strokeColor
  ctx.textBaseline = 'top'
  ctx.font = `${el.fontSize}px sans-serif`
  const lines = el.text.split('\n')
  lines.forEach((line, i) => {
    ctx.fillText(line, el.x, el.y + i * el.fontSize * 1.2)
  })
}

function drawFreehand(
  ctx: CanvasRenderingContext2D,
  el: FreehandElement,
  zoom: number,
): void {
  const pts = el.points
  if (pts.length < 2) return
  const epsilon = 1.5 / zoom
  const simplified = simplifyPoints(pts, epsilon)
  if (simplified.length < 2) return
  ctx.beginPath()
  ctx.moveTo(simplified[0], simplified[1])
  for (let i = 2; i < simplified.length; i += 2) {
    ctx.lineTo(simplified[i], simplified[i + 1])
  }
  ctx.stroke()
}

/**
 * Blue dashed selection border around an element's bounds. Sizes (padding,
 * line width, dash) are divided by zoom so they stay visually constant on
 * screen despite the world-space transform.
 */
export function drawSelectionBox(
  ctx: CanvasRenderingContext2D,
  el: WhiteboardElement,
  zoom: number,
): void {
  const b = elementBounds(el)
  const pad = 6 / zoom
  ctx.save()
  ctx.lineWidth = 1.5 / zoom
  ctx.strokeStyle = '#1971c2'
  ctx.setLineDash([6 / zoom, 4 / zoom])
  ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2)
  ctx.restore()
}

/** Dashed marquee rectangle for box-selection. */
export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  r: WorldRect,
  zoom: number,
): void {
  ctx.save()
  ctx.lineWidth = 1.5 / zoom
  ctx.strokeStyle = '#1971c2'
  ctx.fillStyle = 'rgba(25,113,194,0.08)'
  ctx.setLineDash([6 / zoom, 4 / zoom])
  ctx.fillRect(r.x, r.y, r.width, r.height)
  ctx.strokeRect(r.x, r.y, r.width, r.height)
  ctx.restore()
}

/** Draw resize handles for an element (8 for shapes, 2 for lines). */
export function drawHandles(
  ctx: CanvasRenderingContext2D,
  el: WhiteboardElement,
  zoom: number,
): void {
  const size = 8 / zoom // screen-constant handle size
  for (const h of getHandles(el)) {
    ctx.save()
    ctx.lineWidth = 1 / zoom
    ctx.strokeStyle = '#1971c2'
    ctx.fillStyle = '#ffffff'
    ctx.setLineDash([])
    ctx.fillRect(h.x - size / 2, h.y - size / 2, size, size)
    ctx.strokeRect(h.x - size / 2, h.y - size / 2, size, size)
    ctx.restore()
  }
}

/** Draw the eraser cursor as a visible circle at the given world position. */
export function drawEraserCursor(
  ctx: CanvasRenderingContext2D,
  world: { x: number; y: number },
  zoom: number,
): void {
  const radius = 12 / zoom // ~12 screen pixels, converted to world units
  ctx.save()
  ctx.lineWidth = 1.5 / zoom
  ctx.strokeStyle = '#1e1e1e'
  ctx.fillStyle = 'rgba(0,0,0,0.08)'
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.arc(world.x, world.y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** Draw a remote collaborator's cursor: colored dot + name label. */
export function drawRemoteCursor(
  ctx: CanvasRenderingContext2D,
  cursor: { x: number; y: number; name: string; color: string },
  zoom: number,
): void {
  const r = 5 / zoom
  ctx.save()
  // dot
  ctx.fillStyle = cursor.color
  ctx.beginPath()
  ctx.arc(cursor.x, cursor.y, r, 0, Math.PI * 2)
  ctx.fill()
  // label
  const fontSize = 12 / zoom
  ctx.font = `${fontSize}px sans-serif`
  ctx.textBaseline = 'top'
  const padX = 4 / zoom
  const padY = 2 / zoom
  const textW = ctx.measureText(cursor.name).width
  const labelX = cursor.x + r + padX
  const labelY = cursor.y + r + padY
  ctx.fillStyle = cursor.color
  ctx.fillRect(labelX - padX, labelY - padY, textW + padX * 2, fontSize + padY * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(cursor.name, labelX, labelY)
  ctx.restore()
}
