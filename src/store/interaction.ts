import type { CanvasEngine, Point, PointerInteraction } from '../canvas/engine'
import {
  DEFAULT_FILL,
  DEFAULT_STROKE,
  DEFAULT_STROKE_WIDTH,
  genId,
  type ShapeElement,
  type LineElement,
  type WhiteboardElement,
} from '../collab/elements'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { toolStore, type Tool } from './tool'

const SHAPE_TOOLS: Tool[] = ['rectangle', 'ellipse', 'diamond']
const LINE_TOOLS: Tool[] = ['line', 'arrow']

/**
 * Handles left-button pointer gestures: drawing shapes/lines. The in-progress
 * element is kept as a preview (not in the Yjs doc) and committed on pointerup.
 * After a successful draw the tool auto-switches back to 'select'.
 */
export class DrawController implements PointerInteraction {
  private start: Point | null = null
  preview: WhiteboardElement | null = null

  constructor(
    private doc: WhiteboardDoc,
    private engine: CanvasEngine,
  ) {}

  onDown(world: Point): void {
    const tool = toolStore.get()
    if (![...SHAPE_TOOLS, ...LINE_TOOLS].includes(tool)) return
    this.start = world
    this.preview = this.makeElement(tool, world, world)
    this.engine.markDirty()
  }

  onMove(world: Point): void {
    if (!this.start) return
    const tool = toolStore.get()
    this.preview = this.makeElement(tool, this.start, world)
    this.engine.markDirty()
  }

  onUp(world: Point): void {
    if (!this.start) {
      this.preview = null
      return
    }
    const tool = toolStore.get()
    const el = this.makeElement(tool, this.start, world)
    this.start = null
    this.preview = null

    if (this.isSignificant(el)) {
      this.doc.add(el)
      // Auto-switch back to the select tool after drawing.
      toolStore.set('select')
    }
    this.engine.markDirty()
  }

  private isSignificant(el: WhiteboardElement): boolean {
    if ('x1' in el) {
      const dx = el.x2 - el.x1
      const dy = el.y2 - el.y1
      return Math.hypot(dx, dy) >= 2
    }
    return el.width >= 2 && el.height >= 2
  }

  private makeElement(tool: Tool, a: Point, b: Point): WhiteboardElement {
    const id = this.preview?.id ?? genId()
    if (SHAPE_TOOLS.includes(tool)) {
      const x = Math.min(a.x, b.x)
      const y = Math.min(a.y, b.y)
      const width = Math.abs(b.x - a.x)
      const height = Math.abs(b.y - a.y)
      const shape: ShapeElement = {
        id,
        type: tool as ShapeElement['type'],
        x,
        y,
        width,
        height,
        strokeColor: DEFAULT_STROKE,
        fillColor: DEFAULT_FILL,
        strokeWidth: DEFAULT_STROKE_WIDTH,
      }
      return shape
    }
    // line / arrow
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
