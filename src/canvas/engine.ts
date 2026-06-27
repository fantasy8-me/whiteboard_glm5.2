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

  // pan state
  private panning = false
  private lastPan = { x: 0, y: 0 }
  private spaceHeld = false

  // pluggable world-content renderer (elements, cursors, selection, ...)
  private worldRenderer: WorldRenderer = () => {}

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2D canvas context unavailable')
    this.ctx = ctx
  }

  /** Register the world-content renderer. */
  setWorldRenderer(fn: WorldRenderer): void {
    this.worldRenderer = fn
    this.markDirty()
  }

  getViewport(): Viewport {
    return this.vp
  }

  /** Replace the viewport (e.g. from external state) and redraw. */
  setViewport(vp: Viewport): void {
    this.vp = vp
    this.markDirty()
  }

  markDirty(): void {
    this.dirty = true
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
    // Reset to DPR scale, then apply viewport transform so world drawing uses
    // world units directly.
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

  /** A world-space dot grid that adapts its spacing to the zoom level. */
  private drawGrid(ctx: CanvasRenderingContext2D): void {
    const baseStep = 40 // world units between major dots
    // Visible world bounds.
    const tl = screenToWorld({ x: 0, y: 0 }, this.vp)
    const br = screenToWorld(
      { x: this.cssWidth, y: this.cssHeight },
      this.vp,
    )
    // Keep dot spacing visually stable: step grows when zoomed out.
    let step = baseStep
    while (step * this.vp.zoom < 8) step *= 2
    while (step * this.vp.zoom > 80) step /= 2

    const startX = Math.floor(tl.x / step) * step
    const startY = Math.floor(tl.y / step) * step
    const dotRadius = Math.max(0.5, 1 / this.vp.zoom) // constant screen size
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
  }

  /** Pan when: space held, or middle mouse button, or left-drag on empty. */
  private isPanningStart(e: PointerEvent): boolean {
    if (this.spaceHeld) return true
    if (e.button === 1) return true // middle
    // Left button on empty canvas pans (no elements/tools yet; later stories
    // gate this on the active tool / hit-test result).
    if (e.button === 0) return true
    return false
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.isPanningStart(e)) return
    this.panning = true
    this.lastPan = { x: e.clientX, y: e.clientY }
    this.canvas.style.cursor = 'grabbing'
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.panning) return
    const dx = e.clientX - this.lastPan.x
    const dy = e.clientY - this.lastPan.y
    this.lastPan = { x: e.clientX, y: e.clientY }
    this.vp = {
      ...this.vp,
      offsetX: this.vp.offsetX + dx,
      offsetY: this.vp.offsetY + dy,
    }
    this.markDirty()
  }

  private onPointerUp = (): void => {
    if (this.panning) {
      this.panning = false
      this.canvas.style.cursor = this.spaceHeld ? 'grab' : 'default'
    }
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
