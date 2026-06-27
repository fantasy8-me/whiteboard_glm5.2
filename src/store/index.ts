// Application state store: tool selection, selection set, viewport, editing
// state. Acts as the bridge between React UI and the canvas engine.
export { colorStore, useStrokeColor, useFillColor } from './colors'
export { toolStore, useTool, type Tool } from './tool'
export { selectionStore, useSelection } from './selection'
export { editingStore, useEditing, type EditingState } from './editing'
export {
  createTextAt,
  commitText,
  measureText,
  DEFAULT_FONT_SIZE,
} from './textEditing'
export { InteractionController } from './interaction'
