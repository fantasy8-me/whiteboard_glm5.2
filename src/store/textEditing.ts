import { genId, type TextElement } from '../collab/elements'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { colorStore } from './colors'

export const DEFAULT_FONT_SIZE = 20

let measureCtx: CanvasRenderingContext2D | null = null
function measureContext(): CanvasRenderingContext2D {
  if (!measureCtx) {
    const c = document.createElement('canvas')
    measureCtx = c.getContext('2d')
  }
  return measureCtx!
}

/** Measure the bounding width/height of multiline text at a font size. */
export function measureText(
  text: string,
  fontSize: number,
): { width: number; height: number } {
  const ctx = measureContext()
  ctx.font = `${fontSize}px sans-serif`
  const lines = text.split('\n')
  const width = Math.max(
    1,
    ...lines.map((l) => ctx.measureText(l || ' ').width),
  )
  const height = lines.length * fontSize * 1.2
  return { width, height }
}

/** Create a new empty text element at a world point and return its id. */
export function createTextAt(
  doc: WhiteboardDoc,
  world: { x: number; y: number },
): string {
  const id = genId()
  const el: TextElement = {
    id,
    type: 'text',
    x: world.x,
    y: world.y,
    width: 20,
    height: DEFAULT_FONT_SIZE * 1.2,
    text: '',
    fontSize: DEFAULT_FONT_SIZE,
    strokeColor: colorStore.getStroke(),
    fillColor: 'transparent',
    strokeWidth: 1,
  }
  doc.add(el)
  return id
}

/**
 * Commit the edited text: measure it, write text + geometry to the doc. If the
 * text is empty and the element was newly created, remove it instead.
 */
export function commitText(
  doc: WhiteboardDoc,
  id: string,
  text: string,
  isNew: boolean,
): void {
  const existing = doc.get(id)
  if (!existing || existing.type !== 'text') return
  if (!text.trim() && isNew) {
    doc.remove(id)
    return
  }
  const fontSize = existing.fontSize
  const { width, height } = measureText(text, fontSize)
  doc.update(id, { text, width, height })
}
