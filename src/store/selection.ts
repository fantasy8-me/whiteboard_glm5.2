import { useSyncExternalStore } from 'react'

// The set of selected element ids. External store so the imperative canvas
// controller and React both read/write it.

class SelectionStore {
  private ids = new Set<string>()
  private subs = new Set<() => void>()

  get(): Set<string> {
    return new Set(this.ids)
  }

  has(id: string): boolean {
    return this.ids.has(id)
  }

  set(ids: Iterable<string>): void {
    this.ids = new Set(ids)
    this.emit()
  }

  add(id: string): void {
    if (this.ids.has(id)) return
    this.ids.add(id)
    this.emit()
  }

  remove(id: string): void {
    if (!this.ids.has(id)) return
    this.ids.delete(id)
    this.emit()
  }

  clear(): void {
    if (this.ids.size === 0) return
    this.ids.clear()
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

export const selectionStore = new SelectionStore()

/** React hook returning the current selection as an array of ids. */
export function useSelection(): string[] {
  return useSyncExternalStore(selectionStore.subscribe, () =>
    Array.from(selectionStore.get()),
  )
}
