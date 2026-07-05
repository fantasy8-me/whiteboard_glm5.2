import type { CanvasEngine, Point, PointerInteraction } from '../canvas/engine'
import {
  hitTestHandle,
  resizePatch,
  type HandleId,
} from '../canvas/handles'
import {
  distToSegment,
  elementBounds,
  hitTestPoint,
  hitTestTopmost,
  intersectsRect,
  type WorldRect,
} from '../canvas/hitTest'
import {
  DEFAULT_FILL,
  DEFAULT_STROKE,
  DEFAULT_STROKE_WIDTH,
  genId,
  type FreehandElement,
  type LineElement,
  type ShapeElement,
  type WhiteboardElement,
} from '../collab/elements'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { editingStore } from './editing'
import { selectionStore } from './selection'
import { createTextAt } from './textEditing'
import { toolStore, type Tool } from './tool'

const SHAPE_TOOLS: Tool[] = ['rectangle', 'ellipse', 'diamond']
const LINE_TOOLS: Tool[] = ['line', 'arrow']
const DRAW_TOOLS: Tool[] = [...SHAPE_TOOLS, ...LINE_TOOLS]

// Highlighter defaults: thick, semi-transparent stroke for annotating over content.
const HIGHLIGHTER_STROKE_WIDTH = 20
const HIGHLIGHTER_OPACITY = 0.3

type Mode = 'draw' | 'select' | 'move' | 'resize' | 'erase' | null

/**
 * Unified left-button interaction:
 *  - shape/line tools: drag to draw
 *  - select tool: click-select, marquee box-select, drag body to move,
 *    drag handles to resize (lines use endpoint handles)
 * All mutations write through the Yjs doc so collab/persistence stay in sync.
 */
export class InteractionController implements PointerInteraction {
  private start: Point | null = null
  private mode: Mode = null
  private dragged = false

  // move/resize state
  private originals = new Map<string, WhiteboardElement>()
  private activeHandle: HandleId | null = null

  // freehand drawing state — accumulated points during a stroke
  private freehandPoints: number[] = []
  private freehandTool: 'freehand' | 'highlighter' | null = null

  // eraser cursor world position (visible circle during erase gesture)
  eraserWorld: Point | null = null

  preview: WhiteboardElement | null = null
  marquee: WorldRect | null = null

  constructor(
    private doc: WhiteboardDoc,
    private engine: CanvasEngine,
  ) {}

  onDown(world: Point): void {
    // While a text element is being edited, ignore canvas gestures.
    if (editingStore.get()) return
    const tool = toolStore.get()
    this.start = world
    this.dragged = false

    if (tool === 'select') {
      this.beginSelect(world)
    } else if (tool === 'text') {
      // Click with the text tool creates a text box and enters edit mode.
      const id = createTextAt(this.doc, world)
      selectionStore.set([id])
      editingStore.set(id, true)
      this.mode = null
    } else if (tool === 'freehand' || tool === 'highlighter') {
      this.mode = 'draw'
      this.freehandTool = tool
      this.freehandPoints = [world.x, world.y]
      this.preview = this.makeFreehandPreview()
      this.engine.markDirty()
    } else if (tool === 'eraser') {
      this.mode = 'erase'
      this.eraserWorld = world
      this.eraseAt(world)
      this.engine.markDirty()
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

    switch (this.mode) {
      case 'draw':
        if (this.freehandTool) {
          this.freehandPoints.push(world.x, world.y)
          this.preview = this.makeFreehandPreview()
        } else {
          this.preview = this.makeElement(toolStore.get(), this.start, world)
        }
        this.engine.markDirty()
        break
      case 'select':
        if (this.dragged) {
          this.marquee = normRect(this.start, world)
          this.engine.markDirty()
        }
        break
      case 'move':
        this.applyMove(dx, dy)
        this.engine.markDirty()
        break
      case 'resize':
        this.applyResize(world)
        this.engine.markDirty()
        break
      case 'erase':
        this.eraserWorld = world
        this.eraseAt(world)
        this.engine.markDirty()
        break
    }
  }

  onUp(world: Point): void {
    switch (this.mode) {
      case 'draw': {
        if (this.freehandTool) {
          const el = this.makeFreehandPreview()
          if (this.isSignificant(el)) {
            this.doc.add(el)
          }
          // Keep the freehand/highlighter tool active for continuous drawing.
        } else {
          const drawTool = toolStore.get()
          const el = this.makeElement(drawTool, this.start ?? world, world)
          if (this.isSignificant(el)) {
            this.doc.add(el)
            toolStore.set('select')
          }
        }
        break
      }
      case 'select':
        if (this.dragged && this.marquee) {
          const ids = Array.from(this.doc.snapshot().values())
            .filter((el) => intersectsRect(el, this.marquee!))
            .map((el) => el.id)
          selectionStore.set(ids)
        } else {
          const hit = this.hitAt(world)
          if (!hit) selectionStore.clear()
        }
        break
      case 'move':
      case 'resize':
        // already written live to the doc; nothing to finalize
        break
      case 'erase':
        // elements already deleted during onMove; nothing to finalize
        break
    }

    this.start = null
    this.mode = null
    this.marquee = null
    this.preview = null
    this.freehandPoints = []
    this.freehandTool = null
    this.eraserWorld = null
    this.originals.clear()
    this.activeHandle = null
    this.engine.markDirty()
  }

  // ---- select-mode entry --------------------------------------------------

  private beginSelect(world: Point): void {
    const sel = selectionStore.get()

    // 1. Resize handle hit? (only when a single element is selected)
    if (sel.size === 1) {
      const [id] = sel
      const el = this.doc.get(id)
      if (el) {
        const handle = hitTestHandle(el, world, this.tolerance())
        if (handle) {
          this.mode = 'resize'
          this.activeHandle = handle
          this.originals.set(id, el)
          return
        }
      }
    }

    // 2. Element body hit? -> move (select it first if not already)
    const hit = this.hitAt(world)
    if (hit) {
      if (!sel.has(hit.id)) selectionStore.set([hit.id])
      this.mode = 'move'
      // Capture originals for everything now selected.
      const current = selectionStore.get()
      current.forEach((id) => {
        const e = this.doc.get(id)
        if (e) this.originals.set(id, e)
      })
      return
    }

    // 3. Empty space -> potential marquee
    this.mode = 'select'
    this.marquee = null
  }

  private applyMove(dx: number, dy: number): void {
    this.originals.forEach((orig, id) => {
      this.doc.update(id, translatePatch(orig, dx, dy))
    })
  }

  private applyResize(world: Point): void {
    if (!this.activeHandle) return
    this.originals.forEach((orig, id) => {
      this.doc.update(id, resizePatch(orig, this.activeHandle!, world))
    })
  }

  // ---- helpers ------------------------------------------------------------

  private hitAt(world: Point): WhiteboardElement | null {
    const els = Array.from(this.doc.snapshot().values())
    return hitTestTopmost(els, world, this.tolerance())
  }

  private tolerance(): number {
    return 6 / this.engine.getViewport().zoom
  }

  private eraseAt(world: Point): void {
    const tolerance = this.tolerance()
    const eraserRadius = 12 / this.engine.getViewport().zoom
    // Collect matching ids first, then delete — avoids mutating while iterating.
    const toDelete: string[] = []
    this.doc.snapshot().forEach((el) => {
      if (el.type === 'freehand') {
        // Quick reject: eraser circle does not intersect expanded bounds.
        const b = elementBounds(el)
        if (
          world.x < b.x - eraserRadius ||
          world.x > b.x + b.width + eraserRadius ||
          world.y < b.y - eraserRadius ||
          world.y > b.y + b.height + eraserRadius
        ) {
          return
        }
        // Check each segment: distance from eraser center to segment.
        const pts = el.points
        for (let i = 0; i < pts.length - 2; i += 2) {
          const a = { x: pts[i], y: pts[i + 1] }
          const b = { x: pts[i + 2], y: pts[i + 3] }
          if (distToSegment(world, a, b) < eraserRadius + tolerance) {
            toDelete.push(el.id)
            return
          }
        }
      } else {
        if (hitTestPoint(el, world, tolerance)) {
          toDelete.push(el.id)
        }
      }
    })
    toDelete.forEach((id) => this.doc.remove(id))
  }

  private isSignificant(el: WhiteboardElement): boolean {
    if ('x1' in el) {
      return Math.hypot(el.x2 - el.x1, el.y2 - el.y1) >= 2
    }
    if (el.type === 'freehand') {
      return el.points.length >= 4 // at least 2 points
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

  private makeFreehandPreview(): FreehandElement {
    const isHighlighter = this.freehandTool === 'highlighter'
    return {
      id: this.preview?.id ?? genId(),
      type: 'freehand',
      strokeColor: DEFAULT_STROKE,
      strokeWidth: isHighlighter ? HIGHLIGHTER_STROKE_WIDTH : DEFAULT_STROKE_WIDTH,
      opacity: isHighlighter ? HIGHLIGHTER_OPACITY : 1,
      points: [...this.freehandPoints],
    }
  }
}

function translatePatch(
  orig: WhiteboardElement,
  dx: number,
  dy: number,
): Partial<WhiteboardElement> {
  if ('x1' in orig) {
    return { x1: orig.x1 + dx, y1: orig.y1 + dy, x2: orig.x2 + dx, y2: orig.y2 + dy }
  }
  if (orig.type === 'freehand') {
    return { points: orig.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) }
  }
  return { x: orig.x + dx, y: orig.y + dy }
}

function normRect(a: Point, b: Point): WorldRect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  }
}
