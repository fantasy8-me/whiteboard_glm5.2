import { useEffect, useRef } from 'react'
import { CanvasEngine } from './canvas/engine'
import { drawElement } from './canvas/elementRenderer'
import { WhiteboardDoc } from './collab/yjsDoc'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const doc = new WhiteboardDoc()
    doc.seedTestElement()

    const engine = new CanvasEngine(canvas)
    engine.setWorldRenderer((ctx) => {
      doc.snapshot().forEach((el) => drawElement(ctx, el))
    })
    engine.start()

    const unsub = doc.subscribe(() => engine.markDirty())

    return () => {
      unsub()
      engine.stop()
      doc.ydoc.destroy()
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
