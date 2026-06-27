// Room id resolution from the URL. URL format (per US-012): /#/room/<roomId>.
// When no room is present we fall back to the default 'local' room so the app
// always has somewhere to persist.

export const DEFAULT_ROOM = 'local'

/** Extract the room id from the location hash, or DEFAULT_ROOM if absent. */
export function getRoomId(hash: string = window.location.hash): string {
  // Matches /#/room/<roomId> and /#room/<roomId>
  const match = hash.match(/#\/?room\/([^/?#]+)/)
  const id = match?.[1]
  if (id && id.trim()) return id.trim()
  return DEFAULT_ROOM
}
