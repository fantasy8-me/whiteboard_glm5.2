import { useRef, useSyncExternalStore } from 'react'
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
  // Cache the snapshot so useSyncExternalStore sees the same reference
  // when the values haven't changed (prevents infinite re-render loop).
  const cachedRef = useRef<{ canUndo: boolean; canRedo: boolean } | null>(null)
  return useSyncExternalStore(undoStore.subscribe, () => {
    const canUndo = undoStore.canUndo
    const canRedo = undoStore.canRedo
    const prev = cachedRef.current
    if (prev && prev.canUndo === canUndo && prev.canRedo === canRedo) {
      return prev
    }
    const next = { canUndo, canRedo }
    cachedRef.current = next
    return next
  })
}
