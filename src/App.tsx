import { useEffect, useRef } from 'react'
import { CanvasEngine } from './canvas/engine'
import {
  drawElement,
  drawHandles,
  drawMarquee,
  drawSelectionBox,
} from './canvas/elementRenderer'
import { WhiteboardDoc } from './collab/yjsDoc'
import { attachPersistence } from './collab/persistence'
import { getRoomId } from './collab/room'
import { InteractionController } from './store/interaction'
import { selectionStore } from './store/selection'
import { toolStore } from './store/tool'
import { Toolbar } from './components/Toolbar'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let destroyed = false
    let engine: CanvasEngine | null = null
    let doc: WhiteboardDoc | null = null
    let provider: { destroy: () => void } | null = null
    let unsub: (() => void) | null = null
    let unsubSel: (() => void) | null = null
    let unsubTool: (() => void) | null = null

    const roomId = getRoomId()

    void (async () => {
      doc = new WhiteboardDoc()

      const persistence = attachPersistence(doc, roomId)
      provider = persistence.provider
      await persistence.whenSynced
      if (destroyed) return

      if (doc.snapshot().size === 0) {
        doc.seedTestElement()
      }

      engine = new CanvasEngine(canvas)
      const controller = new InteractionController(doc, engine)
      engine.setInteraction(controller)
      engine.setWorldRenderer((ctx, vp) => {
        const snap = doc!.snapshot()
        snap.forEach((el) => drawElement(ctx, el))
        const sel = selectionStore.get()
        sel.forEach((id) => {
          const el = snap.get(id)
          if (el) drawSelectionBox(ctx, el, vp.zoom)
        })
        // Resize handles only when a single element is selected.
        if (sel.size === 1) {
          const el = snap.get(Array.from(sel)[0])
          if (el) drawHandles(ctx, el, vp.zoom)
        }
        if (controller.preview) drawElement(ctx, controller.preview)
        if (controller.marquee) drawMarquee(ctx, controller.marquee, vp.zoom)
      })
      engine.start()
      engine.markDirty()

      unsub = doc.subscribe(() => engine!.markDirty())
      // Redraw when selection or tool changes (cursor / highlights).
      unsubSel = selectionStore.subscribe(() => engine!.markDirty())
      unsubTool = toolStore.subscribe(() => engine!.markDirty())
    })()

    // Delete selected elements on Delete / Backspace.
    const onDelete = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return
      }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      const ids = selectionStore.get()
      const d = doc
      if (ids.size === 0 || !d) return
      e.preventDefault()
      ids.forEach((id) => d.remove(id))
      selectionStore.clear()
    }
    window.addEventListener('keydown', onDelete)

    return () => {
      destroyed = true
      window.removeEventListener('keydown', onDelete)
      unsub?.()
      unsubSel?.()
      unsubTool?.()
      engine?.stop()
      provider?.destroy()
      doc?.ydoc.destroy()
    }
  }, [])

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{ display: 'block', width: '100vw', height: '100vh' }}
      />
      <Toolbar />
    </>
  )
}

export default App
