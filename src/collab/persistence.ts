import { IndexeddbPersistence } from 'y-indexeddb'
import type { WhiteboardDoc } from './yjsDoc'

// One IndexedDB database per room keeps room data fully isolated.
const DB_PREFIX = 'whiteboard-'

/**
 * Attach y-indexeddb persistence to the doc. The provider automatically loads
 * any persisted state into the Y.Doc on construction and writes back on every
 * change. Resolves once the initial persisted state has been loaded, so callers
 * can render restored content without waiting for a server.
 */
export function attachPersistence(
  doc: WhiteboardDoc,
  roomId: string,
): { provider: IndexeddbPersistence; whenSynced: Promise<void> } {
  const provider = new IndexeddbPersistence(`${DB_PREFIX}${roomId}`, doc.ydoc)
  const whenSynced = new Promise<void>((resolve) => {
    provider.once('synced', () => resolve())
  })
  return { provider, whenSynced }
}
