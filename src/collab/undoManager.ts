import * as Y from 'yjs'
import type { WhiteboardDoc } from './yjsDoc'

/**
 * UndoManagerPair manages two Y.UndoManager instances:
 * - localUm: only tracks operations originating from this client (Ctrl+Z / Ctrl+Shift+Z)
 * - globalUm: tracks all operations regardless of origin (Ctrl+Alt+Z / Ctrl+Alt+Shift+Z)
 *
 * captureTimeout=500ms coalesces rapid mutations (e.g. drag-resize updates) into a
 * single undo step.
 */
export class UndoManagerPair {
  readonly localUm: Y.UndoManager
  readonly globalUm: Y.UndoManager
  private subscribers = new Set<() => void>()

  constructor(doc: WhiteboardDoc) {
    const clientId = doc.ydoc.clientID

    this.localUm = new Y.UndoManager(doc.elements, {
      captureTimeout: 500,
      trackedOrigins: new Set([clientId]),
    })

    this.globalUm = new Y.UndoManager(doc.elements, {
      captureTimeout: 500,
    })

    // Notify subscribers whenever either stack changes.
    const onChange = () => {
      for (const fn of this.subscribers) fn()
    }
    this.localUm.on('stack-item-added', onChange)
    this.localUm.on('stack-item-popped', onChange)
    this.globalUm.on('stack-item-added', onChange)
    this.globalUm.on('stack-item-popped', onChange)
  }

  /** Subscribe to stack changes. Returns an unsubscribe function. */
  subscribe(fn: () => void): () => void {
    this.subscribers.add(fn)
    return () => { this.subscribers.delete(fn) }
  }

  // ── Local undo/redo (only this client's operations) ──

  undo(): void { this.localUm.undo() }
  redo(): void { this.localUm.redo() }
  canUndo(): boolean { return this.localUm.undoStack.length > 0 }
  canRedo(): boolean { return this.localUm.redoStack.length > 0 }

  // ── Global undo/redo (all clients' operations) ──

  globalUndo(): void { this.globalUm.undo() }
  globalRedo(): void { this.globalUm.redo() }
  canGlobalUndo(): boolean { return this.globalUm.undoStack.length > 0 }
  canGlobalRedo(): boolean { return this.globalUm.redoStack.length > 0 }

  /** Destroy both managers and clear subscriptions. */
  destroy(): void {
    this.localUm.destroy()
    this.globalUm.destroy()
    this.subscribers.clear()
  }
}
