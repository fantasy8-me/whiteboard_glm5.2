import type { Awareness } from 'y-protocols/awareness'

export interface Identity {
  name: string
  color: string
}

export interface RemoteCursor {
  clientId: number
  name: string
  color: string
  x: number
  y: number
}

const NAMES = [
  'Panda',
  'Tiger',
  'Falcon',
  'Otter',
  'Lynx',
  'Heron',
  'Fox',
  'Whale',
  'Koala',
  'Raven',
]

const COLORS = [
  '#e03131',
  '#2f9e44',
  '#1971c2',
  '#f08c00',
  '#9c36b5',
  '#0c8599',
  '#e64980',
  '#5f3dc4',
]

/** Generate a random nickname + color for this client. */
export function createIdentity(): Identity {
  const name = NAMES[Math.floor(Math.random() * NAMES.length)]
  const suffix = Math.floor(Math.random() * 90 + 10)
  const color = COLORS[Math.floor(Math.random() * COLORS.length)]
  return { name: `${name}${suffix}`, color }
}

export interface PresenceState extends Identity {
  cursor: { x: number; y: number } | null
}

/** Set this client's local presence (identity + cursor in world coords). */
export function setPresence(
  awareness: Awareness,
  identity: Identity,
  cursor: { x: number; y: number } | null,
): void {
  const state: PresenceState = { ...identity, cursor }
  awareness.setLocalState(state)
}

/** Drop this client's presence (on unload) so others remove the cursor. */
export function clearPresence(awareness: Awareness): void {
  awareness.setLocalState(null)
}

/** Read remote clients' cursors (excludes the local client). */
export function getRemoteCursors(
  awareness: Awareness,
  localClientId: number,
): RemoteCursor[] {
  const out: RemoteCursor[] = []
  awareness.getStates().forEach((state, clientId) => {
    if (clientId === localClientId) return
    if (!state || !state.cursor) return
    out.push({
      clientId,
      name: state.name ?? 'Guest',
      color: state.color ?? '#868e96',
      x: state.cursor.x,
      y: state.cursor.y,
    })
  })
  return out
}
