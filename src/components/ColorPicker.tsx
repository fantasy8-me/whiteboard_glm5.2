import { useEffect, useRef, useState, type RefObject } from 'react'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { colorStore, useStrokeColor, useFillColor } from '../store/colors'
import { selectionStore } from '../store/selection'

interface Props {
  docRef: RefObject<WhiteboardDoc | null>
}

type PickerMode = 'stroke' | 'fill' | null

const STROKE_PRESETS = [
  '#1e1e1e',
  '#868e96',
  '#e03131',
  '#f08c00',
  '#fcc419',
  '#2f9e44',
  '#1971c2',
  '#9c36b5',
  '#e64980',
  '#0c8599',
  '#5f3dc4',
  '#7950f2',
  '#ffffff',
  '#343a40',
]

const FILL_PRESETS = [
  'transparent',
  '#ffffff',
  '#a5d8ff',
  '#b2f2bb',
  '#ffd8a8',
  '#ffc9c9',
  '#d0bfff',
  '#e9ecef',
  '#fff9db',
  '#c5f6fa',
  '#d8f5a2',
  '#f3d9fa',
  '#fcc2d7',
  '#bac8ff',
]

export function ColorPicker({ docRef }: Props) {
  const stroke = useStrokeColor()
  const fill = useFillColor()
  const [mode, setMode] = useState<PickerMode>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  // Close the popover on outside clicks.
  useEffect(() => {
    if (!mode) return
    const onPointer = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (target && pickerRef.current?.contains(target)) return
      setMode(null)
    }
    window.addEventListener('pointerdown', onPointer)
    return () => window.removeEventListener('pointerdown', onPointer)
  }, [mode])

  const applyColor = (color: string) => {
    const doc = docRef.current
    const sel = selectionStore.get()
    if (doc && sel.size > 0) {
      // Apply to all selected elements.
      const field = mode === 'fill' ? 'fillColor' : 'strokeColor'
      sel.forEach((id) => doc.update(id, { [field]: color }))
    }
    // Always update the default (affects future elements).
    if (mode === 'fill') {
      colorStore.setFill(color)
    } else {
      colorStore.setStroke(color)
    }
    setMode(null)
  }

  const presets = mode === 'fill' ? FILL_PRESETS : STROKE_PRESETS
  const currentColor = mode === 'fill' ? fill : stroke

  return (
    <>
      {/* Swatches bar */}
      <div
        style={{
          position: 'fixed',
          top: 66,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 8,
          padding: '6px 10px',
          background: 'rgba(255,255,255,0.9)',
          border: '1px solid #e0e0e0',
          borderRadius: 10,
          boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
          zIndex: 10,
          userSelect: 'none',
        }}
      >
        {/* Stroke swatch */}
        <button
          title="描边颜色"
          onClick={() => setMode(mode === 'stroke' ? null : 'stroke')}
          style={{
            width: 32,
            height: 32,
            border: '1px solid #e0e0e0',
            borderRadius: 6,
            cursor: 'pointer',
            background: stroke,
            boxShadow:
              mode === 'stroke' ? '0 0 0 2px #74c0fc' : '0 1px 3px rgba(0,0,0,0.1)',
            position: 'relative',
          }}
        >
          {stroke === 'transparent' && (
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                color: '#868e96',
              }}
            >
              /
            </span>
          )}
        </button>

        {/* Fill swatch */}
        <button
          title="填充颜色"
          onClick={() => setMode(mode === 'fill' ? null : 'fill')}
          style={{
            width: 32,
            height: 32,
            border: '1px solid #e0e0e0',
            borderRadius: 6,
            cursor: 'pointer',
            background: fill === 'transparent' ? '#ffffff' : fill,
            boxShadow:
              mode === 'fill' ? '0 0 0 2px #74c0fc' : '0 1px 3px rgba(0,0,0,0.1)',
            position: 'relative',
          }}
        >
          {/* Transparent checkerboard hint */}
          {fill === 'transparent' && (
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                color: '#868e96',
              }}
            >
              ∅
            </span>
          )}
        </button>
      </div>

      {/* Popover */}
      {mode && (
        <div
          ref={pickerRef}
          style={{
            position: 'fixed',
            top: 108,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 11,
            padding: 10,
            background: '#ffffff',
            border: '1px solid #e0e0e0',
            borderRadius: 10,
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            userSelect: 'none',
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: '#868e96',
              marginBottom: 8,
              textAlign: 'center',
            }}
          >
            {mode === 'stroke' ? '描边颜色' : '填充颜色'}
          </div>

          {/* Preset grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 28px)',
              gap: 4,
              marginBottom: 8,
            }}
          >
            {presets.map((c) => {
              const isTransparent = c === 'transparent'
              const isSelected = currentColor === c
              return (
                <button
                  key={c}
                  title={isTransparent ? '透明' : c}
                  onClick={() => applyColor(c)}
                  style={{
                    width: 28,
                    height: 28,
                    border: isSelected
                      ? '2px solid #1971c2'
                      : isTransparent
                        ? '1px dashed #adb5bd'
                        : '1px solid #dee2e6',
                    borderRadius: 4,
                    cursor: 'pointer',
                    background: isTransparent
                      ? 'repeating-conic-gradient(#e9ecef 0% 25%, transparent 0% 50%) 50% / 8px 8px'
                      : c,
                    outline: 'none',
                  }}
                />
              )
            })}
          </div>

          {/* Custom color input */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="color"
              value={currentColor === 'transparent' ? '#ffffff' : currentColor}
              onChange={(e) => applyColor(e.target.value)}
              style={{
                width: 28,
                height: 28,
                border: '1px solid #dee2e6',
                borderRadius: 4,
                cursor: 'pointer',
                padding: 2,
              }}
            />
            <span
              style={{
                fontSize: 12,
                color: '#495057',
                fontFamily: 'monospace',
              }}
            >
              {currentColor}
            </span>
          </div>
        </div>
      )}
    </>
  )
}
