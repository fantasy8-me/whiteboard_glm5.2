import { useEffect, useRef } from 'react'
import { CanvasEngine } from './canvas/engine'
import { drawElement } from './canvas/elementRenderer'
import { WhiteboardDoc } from './collab/yjsDoc'
import { attachPersistence } from './collab/persistence'
import { getRoomId } from './collab/room'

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

      // Persist + restore from IndexedDB by room id.
      const persistence = attachPersistence(doc, roomId)
      provider = persistence.provider
      await persistence.whenSynced
      if (destroyed) return

      // Only seed the pipeline-test element into an actually empty room, so a
      // restored room shows its saved content instead.
      if (doc.snapshot().size === 0) {
        doc.seedTestElement()
      }

      engine = new CanvasEngine(canvas)
      engine.setWorldRenderer((ctx) => {
        doc!.snapshot().forEach((el) => drawElement(ctx, el))
      })
      engine.start()
      // Redraw once restored content is in the doc.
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
    <canvas
      ref={canvasRef}
      style={{ display: 'block', width: '100vw', height: '100vh' }}
    />
  )
}

export default App
