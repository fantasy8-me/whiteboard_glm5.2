import { useSyncExternalStore } from 'react'

// The active canvas tool. Shared between the React toolbar and the imperative
// canvas engine via a tiny external store.

export type Tool =
  | 'select'
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'line'
  | 'arrow'
  | 'text'
  | 'freehand'
  | 'highlighter'
  | 'eraser'

class ToolStore {
  private tool: Tool = 'select'
  private subs = new Set<() => void>()

  get(): Tool {
    return this.tool
  }

  set(tool: Tool): void {
    if (this.tool === tool) return
    this.tool = tool
    this.emit()
  }

  subscribe = (fn: () => void): (() => void) => {
    this.subs.add(fn)
    return () => this.subs.delete(fn)
  }

  private emit(): void {
    this.subs.forEach((fn) => fn())
  }
}

export const toolStore = new ToolStore()

/** React hook returning the current tool. */
export function useTool(): Tool {
  return useSyncExternalStore(toolStore.subscribe, () => toolStore.get())
}
