import type {
  LineElement,
  ShapeElement,
  TextElement,
  WhiteboardElement,
} from '../collab/elements'

/**
 * Draw a single element. The ctx already has the viewport transform applied,
 * so all coordinates are world units. Stroke widths are divided by zoom by the
 * caller's transform — we draw strokeWidth in world units so lines scale with
 * zoom (matches Excalidraw behavior).
 */
export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: WhiteboardElement,
): void {
  ctx.save()
  ctx.lineWidth = el.strokeWidth
  ctx.strokeStyle = el.strokeColor
  ctx.fillStyle = el.fillColor
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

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
