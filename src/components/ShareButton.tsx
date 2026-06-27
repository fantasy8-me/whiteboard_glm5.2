import { useState } from 'react'
import { getRoomUrl } from '../collab/room'

/** Copy text to the clipboard with a legacy fallback. */
async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  document.body.removeChild(ta)
}

export function ShareButton() {
  const [toast, setToast] = useState<string | null>(null)

  const onShare = async () => {
    const url = getRoomUrl()
    try {
      await copyText(url)
      setToast('房间链接已复制！')
    } catch {
      setToast('复制失败，请手动复制')
    }
    window.setTimeout(() => setToast(null), 2000)
  }

  return (
    <>
      <button
        onClick={onShare}
        style={{
          position: 'fixed',
          top: 12,
          right: 12,
          zIndex: 10,
          padding: '8px 14px',
          fontSize: 14,
          border: '1px solid #e0e0e0',
          borderRadius: 8,
          background: '#1971c2',
          color: '#fff',
          cursor: 'pointer',
          boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
        }}
      >
        分享
      </button>
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 56,
            right: 12,
            zIndex: 11,
            padding: '8px 14px',
            background: '#1e1e1e',
            color: '#fff',
            borderRadius: 8,
            fontSize: 13,
            boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
          }}
        >
          {toast}
        </div>
      )}
    </>
  )
}
