import { useEffect, useRef } from 'react'
import { CanvasEngine } from './canvas/engine'
import { drawElement } from './canvas/elementRenderer'
import { WhiteboardDoc } from './collab/yjsDoc'
import { attachPersistence } from './collab/persistence'
import { getRoomId } from './collab/room'
import { DrawController } from './store/interaction'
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
      const draw = new DrawController(doc, engine)
      engine.setInteraction(draw)
      engine.setWorldRenderer((ctx) => {
        doc!.snapshot().forEach((el) => drawElement(ctx, el))
        if (draw.preview) drawElement(ctx, draw.preview)
      })
      engine.start()
      engine.markDirty()

      unsub = doc.subscribe(() => engine!.markDirty())
    })()

    return () => {
      destroyed = true
      unsub?.()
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
