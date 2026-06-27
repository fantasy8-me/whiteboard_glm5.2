import {
  createViewport,
  screenToWorld,
  type Viewport,
  zoomAt,
} from './viewport'

/**
 * A callback that draws world-space content onto the canvas. The engine has
 * already applied the DPR + viewport transform, so the callback draws in world
 * coordinates. Returns nothing; later stories register element rendering here.
 */
export type WorldRenderer = (
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
) => void

export interface Point {
  x: number
  y: number
}

/**
 * Left-button pointer interaction (drawing, box-select, moving). The engine
 * converts screen coords to world coords before calling these. Pan is handled
 * separately by the engine (space-hold / middle mouse) and never reaches here.
 */
export interface PointerInteraction {
  onDown(world: Point, e: PointerEvent): void
  onMove(world: Point, e: PointerEvent): void
  onUp(world: Point, e: PointerEvent): void
}

/**
 * CanvasEngine owns the <canvas>, the viewport (pan/zoom), input handling, and
 * the requestAnimationFrame render loop with a dirty flag so we never redraw
 * more than once per frame and skip frames entirely when nothing changed.
 */
export class CanvasEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private vp: Viewport = createViewport()
  private dpr = 1
  private cssWidth = 0
  private cssHeight = 0

  private dirty = true
  private rafId = 0
  private running = false

  // pan state (space-hold or middle mouse only)
  private panning = false
  private lastPan = { x: 0, y: 0 }
  private spaceHeld = false

  // left-button interaction state
  private interaction: PointerInteraction | null = null
  private interacting = false

  private worldRenderer: WorldRenderer = () => {}

  // listeners notified when the viewport (pan/zoom) changes, so overlays
  // (e.g. the text editor) can reposition.
  private viewportSubs = new Set<() => void>()

  // optional cursor-move handler (world coords), for presence broadcasting
  private cursorHandler: ((p: Point) => void) | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2D canvas context unavailable')
    this.ctx = ctx
  }

  setWorldRenderer(fn: WorldRenderer): void {
    this.worldRenderer = fn
    this.markDirty()
  }

  /** Register the left-button interaction handler (drawing / selection). */
  setInteraction(handler: PointerInteraction | null): void {
    this.interaction = handler
  }

  /** Register a cursor-move handler (world coords), for presence broadcasting. */
  setCursorHandler(handler: ((p: Point) => void) | null): void {
    this.cursorHandler = handler
  }

  getViewport(): Viewport {
    return this.vp
  }

  setViewport(vp: Viewport): void {
    this.vp = vp
    this.markDirty()
  }

  markDirty(): void {
    this.dirty = true
  }

  /** Subscribe to viewport (pan/zoom) changes. Returns an unsub. */
  subscribeViewport(cb: () => void): () => void {
    this.viewportSubs.add(cb)
    return () => this.viewportSubs.delete(cb)
  }

  private notifyViewport(): void {
    this.viewportSubs.forEach((fn) => fn())
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.resize()
    this.attach()
    this.loop()
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.rafId)
    this.detach()
  }

  // ---- sizing / DPR -------------------------------------------------------

  resize(): void {
    const dpr = window.devicePixelRatio || 1
    this.dpr = dpr
    this.cssWidth = window.innerWidth
    this.cssHeight = window.innerHeight
    this.canvas.width = Math.floor(this.cssWidth * dpr)
    this.canvas.height = Math.floor(this.cssHeight * dpr)
    this.canvas.style.width = `${this.cssWidth}px`
    this.canvas.style.height = `${this.cssHeight}px`
    this.markDirty()
  }

  // ---- render loop --------------------------------------------------------

  private loop = (): void => {
    if (!this.running) return
    if (this.dirty) {
      this.render()
      this.dirty = false
    }
    this.rafId = requestAnimationFrame(this.loop)
  }

  private render(): void {
    const ctx = this.ctx
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight)

    ctx.save()
    ctx.translate(this.vp.offsetX, this.vp.offsetY)
    ctx.scale(this.vp.zoom, this.vp.zoom)
    this.drawGrid(ctx)
    this.worldRenderer(ctx, this.vp)
    ctx.restore()
  }

  private drawGrid(ctx: CanvasRenderingContext2D): void {
    const baseStep = 40
    const tl = screenToWorld({ x: 0, y: 0 }, this.vp)
    const br = screenToWorld(
      { x: this.cssWidth, y: this.cssHeight },
      this.vp,
    )
    let step = baseStep
    while (step * this.vp.zoom < 8) step *= 2
    while (step * this.vp.zoom > 80) step /= 2

    const startX = Math.floor(tl.x / step) * step
    const startY = Math.floor(tl.y / step) * step
    const dotRadius = Math.max(0.5, 1 / this.vp.zoom)
    ctx.fillStyle = '#e2e2e2'
    for (let x = startX; x <= br.x; x += step) {
      for (let y = startY; y <= br.y; y += step) {
        ctx.beginPath()
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // ---- input --------------------------------------------------------------

  private attach(): void {
    window.addEventListener('resize', this.onResize)
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false })
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
  }

  private detach(): void {
    window.removeEventListener('resize', this.onResize)
    this.canvas.removeEventListener('wheel', this.onWheel)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    window.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
  }

  private onResize = (): void => {
    this.resize()
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault()
    const factor = Math.exp(-e.deltaY * 0.0015)
    const nextZoom = this.vp.zoom * factor
    this.vp = zoomAt({ x: e.clientX, y: e.clientY }, nextZoom, this.vp)
    this.markDirty()
    this.notifyViewport()
  }

  private onPointerDown = (e: PointerEvent): void => {
    // Pan takes priority: space-held (any button) or middle mouse.
    if (this.spaceHeld || e.button === 1) {
      this.panning = true
      this.lastPan = { x: e.clientX, y: e.clientY }
      this.canvas.style.cursor = 'grabbing'
      return
    }
    // Left button -> delegate to the registered interaction.
    if (e.button === 0 && this.interaction) {
      this.interacting = true
      this.interaction.onDown(this.toWorld(e), e)
    }
  }

  private onPointerMove = (e: PointerEvent): void => {
    // Always broadcast cursor position (throttled by the caller).
    this.cursorHandler?.(this.toWorld(e))
    if (this.panning) {
      const dx = e.clientX - this.lastPan.x
      const dy = e.clientY - this.lastPan.y
      this.lastPan = { x: e.clientX, y: e.clientY }
      this.vp = {
        ...this.vp,
        offsetX: this.vp.offsetX + dx,
        offsetY: this.vp.offsetY + dy,
      }
      this.markDirty()
      this.notifyViewport()
      return
    }
    if (this.interacting && this.interaction) {
      this.interaction.onMove(this.toWorld(e), e)
    }
  }

  private onPointerUp = (e: PointerEvent): void => {
    if (this.panning) {
      this.panning = false
      this.canvas.style.cursor = this.spaceHeld ? 'grab' : 'default'
      return
    }
    if (this.interacting && this.interaction) {
      this.interacting = false
      this.interaction.onUp(this.toWorld(e), e)
    }
  }

  private toWorld(e: PointerEvent): Point {
    return screenToWorld({ x: e.clientX, y: e.clientY }, this.vp)
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && !this.spaceHeld) {
      this.spaceHeld = true
      this.canvas.style.cursor = 'grab'
    }
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space') {
      this.spaceHeld = false
      if (!this.panning) this.canvas.style.cursor = 'default'
    }
  }
}
