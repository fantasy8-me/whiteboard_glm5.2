import { useEffect, useRef, useState } from 'react'
import { CanvasEngine } from './canvas/engine'
import {
  drawElement,
  drawHandles,
  drawMarquee,
  drawSelectionBox,
} from './canvas/elementRenderer'
import { hitTestTopmost } from './canvas/hitTest'
import { screenToWorld } from './canvas/viewport'
import { WhiteboardDoc } from './collab/yjsDoc'
import { attachPersistence } from './collab/persistence'
import { getRoomId } from './collab/room'
import { attachSync } from './collab/sync'
import { TextEditor } from './components/TextEditor'
import { Toolbar } from './components/Toolbar'
import { editingStore } from './store/editing'
import { InteractionController } from './store/interaction'
import { selectionStore } from './store/selection'
import { createTextAt } from './store/textEditing'
import { toolStore } from './store/tool'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<CanvasEngine | null>(null)
  const docRef = useRef<WhiteboardDoc | null>(null)
  const [, setReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let destroyed = false
    let engine: CanvasEngine | null = null
    let doc: WhiteboardDoc | null = null
    let provider: { destroy: () => void } | null = null
    let syncProvider: { destroy: () => void } | null = null
    let unsub: (() => void) | null = null
    let unsubSel: (() => void) | null = null
    let unsubTool: (() => void) | null = null
    let unsubEdit: (() => void) | null = null

    const roomId = getRoomId()

    void (async () => {
      doc = new WhiteboardDoc()

      const persistence = attachPersistence(doc, roomId)
      provider = persistence.provider
      await persistence.whenSynced
      if (destroyed) return

      // Connect to the relay for real-time multi-user sync (auto-reconnects).
      syncProvider = attachSync(doc, roomId)

      if (doc.snapshot().size === 0) {
        doc.seedTestElement()
      }

      engine = new CanvasEngine(canvas)
      const controller = new InteractionController(doc, engine)
      engine.setInteraction(controller)
      engine.setWorldRenderer((ctx, vp) => {
        const snap = doc!.snapshot()
        const editingId = editingStore.get()?.id
        snap.forEach((el) => {
          if (el.id === editingId) return // hidden behind the editor overlay
          drawElement(ctx, el)
        })
        const sel = selectionStore.get()
        sel.forEach((id) => {
          const el = snap.get(id)
          if (el && id !== editingId) drawSelectionBox(ctx, el, vp.zoom)
        })
        if (sel.size === 1) {
          const el = snap.get(Array.from(sel)[0])
          if (el && el.id !== editingId) drawHandles(ctx, el, vp.zoom)
        }
        if (controller.preview) drawElement(ctx, controller.preview)
        if (controller.marquee) drawMarquee(ctx, controller.marquee, vp.zoom)
      })
      engine.start()
      engine.markDirty()

      engineRef.current = engine
      docRef.current = doc
      setReady(true)

      unsub = doc.subscribe(() => engine!.markDirty())
      unsubSel = selectionStore.subscribe(() => engine!.markDirty())
      unsubTool = toolStore.subscribe(() => engine!.markDirty())
      unsubEdit = editingStore.subscribe(() => engine!.markDirty())
    })()

    // Double-click: edit an existing text element, or create a new one in empty space.
    const onDblClick = (e: MouseEvent) => {
      if (editingStore.get()) return
      const engine = engineRef.current
      const doc = docRef.current
      if (!engine || !doc) return
      const vp = engine.getViewport()
      const world = screenToWorld({ x: e.clientX, y: e.clientY }, vp)
      const hit = hitTestTopmost(
        Array.from(doc.snapshot().values()),
        world,
        6 / vp.zoom,
      )
      if (hit && hit.type === 'text') {
        selectionStore.set([hit.id])
        editingStore.set(hit.id, false)
      } else if (!hit) {
        const id = createTextAt(doc, world)
        selectionStore.set([id])
        editingStore.set(id, true)
      }
    }
    canvas.addEventListener('dblclick', onDblClick)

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
      const d = docRef.current
      if (ids.size === 0 || !d) return
      e.preventDefault()
      ids.forEach((id) => d.remove(id))
      selectionStore.clear()
    }
    window.addEventListener('keydown', onDelete)

    return () => {
      destroyed = true
      canvas.removeEventListener('dblclick', onDblClick)
      window.removeEventListener('keydown', onDelete)
      unsub?.()
      unsubSel?.()
      unsubTool?.()
      unsubEdit?.()
      engine?.stop()
      syncProvider?.destroy()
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
      <TextEditor engineRef={engineRef} docRef={docRef} />
    </>
  )
}

export default App
