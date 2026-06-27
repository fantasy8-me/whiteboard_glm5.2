import { useEffect, type RefObject } from 'react'
import type { WhiteboardDoc } from '../collab/yjsDoc'
import { toolStore, useTool, type Tool } from '../store/tool'
import { ColorPicker } from './ColorPicker'

interface ToolDef {
  tool: Tool
  label: string
  icon: string
  shortcut: string
}

const TOOLS: ToolDef[] = [
  { tool: 'select', label: '选择', icon: '↖', shortcut: 'v' },
  { tool: 'rectangle', label: '矩形', icon: '▭', shortcut: 'r' },
  { tool: 'ellipse', label: '椭圆', icon: '◯', shortcut: 'o' },
  { tool: 'diamond', label: '菱形', icon: '◇', shortcut: 'd' },
  { tool: 'line', label: '直线', icon: '╱', shortcut: 'l' },
  { tool: 'arrow', label: '箭头', icon: '→', shortcut: 'a' },
  { tool: 'text', label: '文本', icon: 'T', shortcut: 't' },
]

export function Toolbar({ docRef }: { docRef: RefObject<WhiteboardDoc | null> }) {
  const current = useTool()

  // Keyboard shortcuts for tool switching.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't hijack typing in inputs / text editing.
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return
      }
      const match = TOOLS.find((t) => t.shortcut === e.key.toLowerCase())
      if (match) {
        e.preventDefault()
        toolStore.set(match.tool)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      style={{
        position: 'fixed',
        top: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: 4,
        padding: 6,
        background: 'rgba(255,255,255,0.9)',
        border: '1px solid #e0e0e0',
        borderRadius: 10,
        boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
        zIndex: 10,
        userSelect: 'none',
      }}
    >
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          title={`${t.label} (${t.shortcut})`}
          onClick={() => toolStore.set(t.tool)}
          style={{
            width: 38,
            height: 38,
            fontSize: 18,
            border: '1px solid transparent',
            borderRadius: 8,
            background: current === t.tool ? '#e7f5ff' : 'transparent',
            borderColor: current === t.tool ? '#74c0fc' : 'transparent',
            cursor: 'pointer',
            color: '#1e1e1e',
          }}
        >
          {t.icon}
        </button>
      ))}
      <span style={{ width: 1, alignSelf: 'stretch', margin: '4px 4px', background: '#e0e0e0' }} />
      <ColorPicker docRef={docRef} />
    </div>
  )
}
