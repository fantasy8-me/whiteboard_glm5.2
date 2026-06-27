// Room id resolution from the URL. URL format (per US-012): /#/room/<roomId>.
// When no room is present we generate a new random room and redirect.

export const DEFAULT_ROOM = 'local'

const ROOM_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** Generate a short random room id (8 chars). */
export function genRoomId(): string {
  let id = ''
  for (let i = 0; i < 8; i++) {
    id += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)]
  }
  return id
}

/** Extract the room id from the location hash, or DEFAULT_ROOM if absent. */
export function getRoomId(hash: string = window.location.hash): string {
  // Matches /#/room/<roomId> and /#room/<roomId>
  const match = hash.match(/#\/?room\/([^/?#]+)/)
  const id = match?.[1]
  if (id && id.trim()) return id.trim()
  return DEFAULT_ROOM
}

/**
 * Ensure the URL has a room id. If absent, generate one and redirect to
 * /#/room/<id>. Returns the resolved room id.
 */
export function ensureRoomId(): string {
  const match = window.location.hash.match(/#\/?room\/([^/?#]+)/)
  if (match && match[1].trim()) return match[1].trim()
  const id = genRoomId()
  window.location.hash = `/room/${id}`
  return id
}

/** Build the full shareable URL for the current room. */
export function getRoomUrl(hash: string = window.location.hash): string {
  const id = getRoomId(hash)
  return `${window.location.origin}${window.location.pathname}#/room/${id}`
}

