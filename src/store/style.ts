import { useSyncExternalStore } from 'react'
import { DEFAULT_FILL, DEFAULT_STROKE } from '../collab/elements'

// The "current" stroke / fill colors. Dual purpose, Excalidraw-style:
//  - when nothing is selected they are the default for the next drawn element,
//  - when a single element is selected they mirror (and editing them mutates)
//    that element's colors.
// External store so the imperative canvas controller and React UI both read it.

export interface StyleState {
  strokeColor: string
  fillColor: string
}

class StyleStore {
  private strokeColor: string = DEFAULT_STROKE
  private fillColor: string = DEFAULT_FILL
  // Cached snapshot — useSyncExternalStore requires getSnapshot to return a
  // referentially-stable value when nothing changed.
  private snapshot: StyleState = { strokeColor: DEFAULT_STROKE, fillColor: DEFAULT_FILL }
  private subs = new Set<() => void>()

  getStroke(): string {
    return this.strokeColor
  }

  getFill(): string {
    return this.fillColor
  }

  /** Cached snapshot for useSyncExternalStore (stable across unchanged reads). */
  getSnapshot(): StyleState {
    return this.snapshot
  }

  setStroke(color: string): void {
    this.set(color, undefined)
  }

  setFill(color: string): void {
    this.set(undefined, color)
  }

  /** Update stroke and/or fill. `undefined` leaves a channel unchanged. */
  set(stroke: string | undefined, fill: string | undefined): void {
    let changed = false
    if (stroke !== undefined && stroke !== this.strokeColor) {
      this.strokeColor = stroke
      changed = true
    }
    if (fill !== undefined && fill !== this.fillColor) {
      this.fillColor = fill
      changed = true
    }
    if (changed) {
      this.snapshot = { strokeColor: this.strokeColor, fillColor: this.fillColor }
      this.emit()
    }
  }

  subscribe = (fn: () => void): (() => void) => {
    this.subs.add(fn)
    return () => this.subs.delete(fn)
  }

  private emit(): void {
    this.subs.forEach((fn) => fn())
  }
}

export const styleStore = new StyleStore()

/** React hook returning the current stroke / fill colors. */
export function useStyle(): StyleState {
  return useSyncExternalStore(styleStore.subscribe, () => styleStore.getSnapshot())
}
