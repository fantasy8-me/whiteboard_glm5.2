import { useSyncExternalStore } from 'react'

// Which text element (if any) is currently being edited. `isNew` flags a
// freshly-created empty text box so it can be removed if the user types nothing.

export interface EditingState {
  id: string
  isNew: boolean
}

class EditingStore {
  private state: EditingState | null = null
  private subs = new Set<() => void>()

  get(): EditingState | null {
    return this.state
  }

  set(id: string, isNew: boolean): void {
    this.state = { id, isNew }
    this.emit()
  }

  clear(): void {
    if (!this.state) return
    this.state = null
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

export const editingStore = new EditingStore()

/** React hook returning the current editing state (or null). */
export function useEditing(): EditingState | null {
  return useSyncExternalStore(editingStore.subscribe, () => editingStore.get())
}
