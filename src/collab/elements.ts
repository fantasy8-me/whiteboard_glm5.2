// Element type definitions for the whiteboard document model.
//
// Geometry conventions:
//  - rectangle / ellipse / diamond / text: x, y, width, height (top-left origin)
//  - line / arrow: x1, y1, x2, y2 (two endpoints)
// All elements share style fields. Coordinates are world units.

export type ElementType =
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'line'
  | 'arrow'
  | 'text'
  | 'freehand'

export interface BaseElement {
  id: string
  type: ElementType
  strokeColor: string
  fillColor: string
  strokeWidth: number
}

export interface ShapeElement extends BaseElement {
  type: 'rectangle' | 'ellipse' | 'diamond'
  x: number
  y: number
  width: number
  height: number
}

export interface LineElement extends BaseElement {
  type: 'line' | 'arrow'
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface TextElement extends BaseElement {
  type: 'text'
  x: number
  y: number
  width: number
  height: number
  text: string
  fontSize: number
}

export interface FreehandElement {
  id: string
  type: 'freehand'
  strokeColor: string
  strokeWidth: number
  opacity: number
  points: number[]
}

export type WhiteboardElement = ShapeElement | LineElement | TextElement | FreehandElement

export const DEFAULT_STROKE = '#1e1e1e'
export const DEFAULT_FILL = 'transparent'
export const DEFAULT_STROKE_WIDTH = 2

/** Generate a unique element id. */
export function genId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Field list per geometry kind, used when reading/writing a Y.Map element. */
export type ElementField =
  | 'id'
  | 'type'
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'x1'
  | 'y1'
  | 'x2'
  | 'y2'
  | 'text'
  | 'fontSize'
  | 'strokeColor'
  | 'fillColor'
  | 'strokeWidth'
  | 'points'
  | 'opacity'
