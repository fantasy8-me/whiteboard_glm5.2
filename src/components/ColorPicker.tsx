import { useEffect, useRef, useState, type RefObject } from 'react'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { selectionStore } from '../store/selection'
import { styleStore, useStyle } from '../store/style'

// Preset palette (opaque). The fill row additionally offers "transparent".
const COLORS = [
  '#1e1e1e',
  '#e03131',
  '#2f9e44',
  '#1971c2',
  '#f08c00',
  '#9c36b5',
  '#868e96',
]

const CHECKER: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
}

interface Props {
  docRef: RefObject<WhiteboardDoc | null>
}

/**
 * Stroke / fill color picker. Mirrors the current style (used as the default
 * for newly drawn elements) and, when elements are selected, recolors them
 * through the Yjs doc so changes propagate to collaborators and persistence.
 */
export function ColorPicker({ docRef }: Props) {
  const style = useStyle()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const applyStroke = (color: string) => {
    styleStore.setStroke(color)
    const doc = docRef.current
    if (doc) selectionStore.get().forEach((id) => doc.update(id, { strokeColor: color }))
  }

  const applyFill = (color: string) => {
    styleStore.setFill(color)
    const doc = docRef.current
    if (doc) selectionStore.get().forEach((id) => doc.update(id, { fillColor: color }))
  }

  const fillSwatchBg = style.fillColor === 'transparent' ? CHECKER : { background: style.fillColor }

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        title="颜色"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: 38,
          height: 38,
          border: '1px solid transparent',
          borderRadius: 8,
          background: open ? '#e7f5ff' : 'transparent',
          borderColor: open ? '#74c0fc' : 'transparent',
          cursor: 'pointer',
          padding: 0,
          position: 'relative',
        }}
      >
        {/* stroke ring */}
        <span
          style={{
            position: 'absolute',
            left: 5,
            top: 5,
            width: 24,
            height: 24,
            borderRadius: 6,
            border: `3px solid ${style.strokeColor}`,
            ...CHECKER,
          }}
        />
        {/* fill chip */}
        <span
          style={{
            position: 'absolute',
            right: 4,
            bottom: 4,
            width: 16,
            height: 16,
            borderRadius: 4,
            border: '1px solid rgba(0,0,0,0.2)',
            ...fillSwatchBg,
          }}
        />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 44,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#fff',
            border: '1px solid #e0e0e0',
            borderRadius: 10,
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            padding: 10,
            zIndex: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            width: 184,
          }}
        >
          <Channel
            label="描边"
            colors={COLORS}
            current={style.strokeColor}
            onPick={applyStroke}
            allowTransparent={false}
          />
          <Channel
            label="填充"
            colors={COLORS}
            current={style.fillColor}
            onPick={applyFill}
            allowTransparent
          />
        </div>
      )}
    </div>
  )
}

interface ChannelProps {
  label: string
  colors: string[]
  current: string
  onPick: (color: string) => void
  allowTransparent: boolean
}

function Channel({ label, colors, current, onPick, allowTransparent }: ChannelProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, color: '#495057', width: 32 }}>{label}</span>
        <input
          type="color"
          value={current === 'transparent' ? '#ffffff' : current}
          onChange={(e) => onPick(e.target.value)}
          style={{ width: 24, height: 24, padding: 0, border: '1px solid #e0e0e0', borderRadius: 6, cursor: 'pointer', background: 'none' }}
        />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingLeft: 40 }}>
        {allowTransparent && (
          <Swatch
            key="transparent"
            active={current === 'transparent'}
            onClick={() => onPick('transparent')}
            style={CHECKER}
            diagonal
          />
        )}
        {colors.map((c) => (
          <Swatch
            key={c}
            active={current === c}
            onClick={() => onPick(c)}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  )
}

interface SwatchProps {
  active: boolean
  onClick: () => void
  style: React.CSSProperties
  diagonal?: boolean
}

function Swatch({ active, onClick, style, diagonal }: SwatchProps) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 20,
        height: 20,
        padding: 0,
        borderRadius: 5,
        border: active ? '2px solid #1971c2' : '1px solid rgba(0,0,0,0.15)',
        cursor: 'pointer',
        position: 'relative',
        ...style,
      }}
    >
      {diagonal && (
        <span
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(to top right, transparent calc(50% - 1px), #e03131, transparent calc(50% + 1px))',
          }}
        />
      )}
    </button>
  )
}
