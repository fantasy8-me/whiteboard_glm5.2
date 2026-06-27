import { useSyncExternalStore } from 'react'

/**
 * Current stroke and fill colors for newly-created elements. When elements are
 * selected, the ColorPicker writes directly to those elements' Yjs fields.
 *
 * Follows the same external-store pattern as toolStore / selectionStore so the
 * imperative canvas code and React components can share state without React
 * re-render overhead.
 */
class ColorStore {
  private stroke = '#1e1e1e'
  private fill = 'transparent'
  private subs = new Set<() => void>()

  getStroke(): string {
    return this.stroke
  }

  getFill(): string {
    return this.fill
  }

  setStroke(color: string): void {
    if (this.stroke === color) return
    this.stroke = color
    this.emit()
  }

  setFill(color: string): void {
    if (this.fill === color) return
    this.fill = color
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

export const colorStore = new ColorStore()

/** React hook returning the current stroke color. */
export function useStrokeColor(): string {
  return useSyncExternalStore(colorStore.subscribe, () => colorStore.getStroke())
}

/** React hook returning the current fill color. */
export function useFillColor(): string {
  return useSyncExternalStore(colorStore.subscribe, () => colorStore.getFill())
}
