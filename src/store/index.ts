// Application state store: tool selection, selection set, viewport, editing
// state. Acts as the bridge between React UI and the canvas engine.
export { toolStore, useTool, type Tool } from './tool'
export { selectionStore, useSelection } from './selection'
export { InteractionController } from './interaction'
