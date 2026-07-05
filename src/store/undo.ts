import { useSyncExternalStore } from 'react'
import type { UndoManagerPair } from '../collab/undoManager'

/**
 * UndoStore bridges the Imperative UndoManagerPair (created async inside the
 * canvas bootstrap) with React components like Toolbar. Components read
 * canUndo/canRedo reactively and dispatch undo/redo actions.
 *
 * Pattern matches toolStore / selectionStore / editingStore.
 */
class UndoStore {
  private _um: UndoManagerPair | null = null
  private _unsubUm: (() => void) | null = null
  private subs = new Set<() => void>()

  get canUndo(): boolean {
    return this._um?.canUndo() ?? false
  }

  get canRedo(): boolean {
    return this._um?.canRedo() ?? false
  }

  /** Attach an UndoManagerPair so the store tracks its stack changes. */
  setUndoManager(um: UndoManagerPair | null): void {
    this._unsubUm?.()
    this._um = um
    if (um) {
      this._unsubUm = um.subscribe(() => this.emit())
    } else {
      this._unsubUm = null
    }
    this.emit()
  }

  undo(): void {
    this._um?.undo()
  }

  redo(): void {
    this._um?.redo()
  }

  subscribe = (fn: () => void): (() => void) => {
    this.subs.add(fn)
    return () => {
      this.subs.delete(fn)
    }
  }

  private emit(): void {
    this.subs.forEach((fn) => fn())
  }
}

export const undoStore = new UndoStore()

/** React hook returning undo/redo availability state. */
export function useUndoState(): { canUndo: boolean; canRedo: boolean } {
  return useSyncExternalStore(undoStore.subscribe, () => ({
    canUndo: undoStore.canUndo,
    canRedo: undoStore.canRedo,
  }))
}
