import type { CanvasEngine, Point, PointerInteraction } from '../canvas/engine'
import {
  hitTestTopmost,
  intersectsRect,
  type WorldRect,
} from '../canvas/hitTest'
import {
  DEFAULT_FILL,
  DEFAULT_STROKE,
  DEFAULT_STROKE_WIDTH,
  genId,
  type LineElement,
  type ShapeElement,
  type WhiteboardElement,
} from '../collab/elements'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { selectionStore } from './selection'
import { toolStore, type Tool } from './tool'

const SHAPE_TOOLS: Tool[] = ['rectangle', 'ellipse', 'diamond']
const LINE_TOOLS: Tool[] = ['line', 'arrow']
const DRAW_TOOLS: Tool[] = [...SHAPE_TOOLS, ...LINE_TOOLS]

type Mode = 'draw' | 'select' | null

/**
 * Unified left-button interaction: drawing for shape/line tools, and click
 * select / marquee box-select for the select tool. The in-progress draw
 * element and the marquee rect are exposed for the renderer to draw as previews.
 */
export class InteractionController implements PointerInteraction {
  private start: Point | null = null
  private mode: Mode = null
  private dragged = false

  preview: WhiteboardElement | null = null
  marquee: WorldRect | null = null

  constructor(
    private doc: WhiteboardDoc,
    private engine: CanvasEngine,
  ) {}

  onDown(world: Point): void {
    const tool = toolStore.get()
    this.start = world
    this.dragged = false

    if (tool === 'select') {
      this.mode = 'select'
      const hit = this.hitAt(world)
      if (hit) {
        selectionStore.set([hit.id])
      }
      // else: wait to see if this becomes a marquee drag
    } else if (DRAW_TOOLS.includes(tool)) {
      this.mode = 'draw'
      this.preview = this.makeElement(tool, world, world)
      this.engine.markDirty()
    }
  }

  onMove(world: Point): void {
    if (!this.start || !this.mode) return
    const dx = world.x - this.start.x
    const dy = world.y - this.start.y
    if (!this.dragged && Math.hypot(dx, dy) > 2) this.dragged = true

    if (this.mode === 'draw') {
      this.preview = this.makeElement(toolStore.get(), this.start, world)
      this.engine.markDirty()
    } else if (this.mode === 'select' && this.dragged) {
      this.marquee = normRect(this.start, world)
      this.engine.markDirty()
    }
  }

  onUp(world: Point): void {
    if (this.mode === 'draw') {
      const tool = toolStore.get()
      const el = this.makeElement(tool, this.start ?? world, world)
      if (this.isSignificant(el)) {
        this.doc.add(el)
        toolStore.set('select')
      }
    } else if (this.mode === 'select') {
      if (this.dragged && this.marquee) {
        const ids = Array.from(this.doc.snapshot().values())
          .filter((el) => intersectsRect(el, this.marquee!))
          .map((el) => el.id)
        selectionStore.set(ids)
      } else {
        // Plain click: deselect if it landed on empty space.
        const hit = this.hitAt(world)
        if (!hit) selectionStore.clear()
      }
    }

    this.start = null
    this.mode = null
    this.marquee = null
    this.preview = null
    this.engine.markDirty()
  }

  private hitAt(world: Point): WhiteboardElement | null {
    const els = Array.from(this.doc.snapshot().values())
    return hitTestTopmost(els, world, this.tolerance())
  }

  private tolerance(): number {
    // ~6 screen px, converted to world units so hit areas stay visually stable.
    return 6 / this.engine.getViewport().zoom
  }

  private isSignificant(el: WhiteboardElement): boolean {
    if ('x1' in el) {
      return Math.hypot(el.x2 - el.x1, el.y2 - el.y1) >= 2
    }
    return el.width >= 2 && el.height >= 2
  }

  private makeElement(tool: Tool, a: Point, b: Point): WhiteboardElement {
    const id = this.preview?.id ?? genId()
    if (SHAPE_TOOLS.includes(tool)) {
      const shape: ShapeElement = {
        id,
        type: tool as ShapeElement['type'],
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(b.x - a.x),
        height: Math.abs(b.y - a.y),
        strokeColor: DEFAULT_STROKE,
        fillColor: DEFAULT_FILL,
        strokeWidth: DEFAULT_STROKE_WIDTH,
      }
      return shape
    }
    const line: LineElement = {
      id,
      type: tool as LineElement['type'],
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      strokeColor: DEFAULT_STROKE,
      fillColor: DEFAULT_FILL,
      strokeWidth: DEFAULT_STROKE_WIDTH,
    }
    return line
  }
}

function normRect(a: Point, b: Point): WorldRect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  }
}
