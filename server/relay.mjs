// Stateless WebSocket relay for Yjs CRDT sync (y-websocket compatible protocol).
//
// In-memory only: each room has a Y.Doc (with shared awareness) held in process
// memory so late-joining clients can sync existing state. Nothing is persisted
// to disk — a process restart clears all rooms (acceptable per US-009). Clients
// in the same room receive each other's binary updates; connections and their
// awareness states are cleaned up on close, and empty rooms are dropped.
//
// Room routing: the URL path is the room id, e.g. /room/abc123.
// Start with `npm run server` (defaults to port 1234, override with PORT).

import { WebSocketServer } from 'ws'
import * as Y from 'yjs'
import * as syncProtocol from 'y-protocols/sync'
import * as awarenessProtocol from 'y-protocols/awareness'
import * as encoding from 'lib0/encoding'
import * as decoding from 'lib0/decoding'

const PORT = Number(process.env.PORT) || 1234

// y-websocket message types (must match the client's constants exactly).
const messageSync = 0
const messageAwareness = 1
const messageSynced = 2
const messageQueryAwareness = 3

const wsReadyStateConnecting = 0
const wsReadyStateOpen = 1

/**
 * @typedef {{ doc: Y.Doc, conns: Map<any, Set<number>>, awareness: any }} Room
 * @type {Map<string, Room>}
 */
const rooms = new Map()

function readRoomId(path) {
  const m = path.match(/^\/room\/([^/?#]+)/)
  return m ? m[1] : path.replace(/^\/+/, '') || 'default'
}

function send(conn, message) {
  if (conn.readyState !== wsReadyStateOpen && conn.readyState !== wsReadyStateConnecting) return
  conn.send(message, (err) => {
    if (err) conn.close()
  })
}

/** Broadcast a doc update to every connection in the room. */
function broadcast(room, message, exclude = null) {
  for (const conn of room.conns.keys()) {
    if (conn === exclude) continue
    send(conn, message)
  }
}

function getRoom(roomId) {
  let room = rooms.get(roomId)
  if (room) return room

  const doc = new Y.Doc()
  const awareness = new awarenessProtocol.Awareness(doc)
  const conns = new Map()

  doc.on('update', (update) => {
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, messageSync)
    syncProtocol.writeUpdate(encoder, update)
    const message = encoding.toUint8Array(encoder)
    broadcast({ doc, conns, awareness }, message)
  })

  awareness.on('update', ({ added, updated, removed }, origin) => {
    const changedStates = added.concat(updated).concat(removed)
    // Remember which clientIDs each connection owns so we can clear them on
    // disconnect.
    if (origin) {
      const owned = conns.get(origin)
      if (owned) {
        added.forEach((id) => owned.add(id))
      }
    }
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, messageAwareness)
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(awareness, changedStates),
    )
    broadcast({ doc, conns, awareness }, encoding.toUint8Array(encoder))
  })

  room = { doc, conns, awareness }
  rooms.set(roomId, room)
  return room
}

function setupConnection(conn, room) {
  const { doc, conns, awareness } = room
  conn.binaryType = 'arraybuffer'
  conns.set(conn, new Set())

  // 1. Send sync step 1 so the client replies with missing state.
  const encoder = encoding.createEncoder()
  encoding.writeVarUint(encoder, messageSync)
  syncProtocol.writeSyncStep1(encoder, doc)
  send(conn, encoding.toUint8Array(encoder))

  // 2. If there is existing awareness, send it to the new client.
  const awarenessStates = awareness.getStates()
  if (awarenessStates.size > 0) {
    const awEncoder = encoding.createEncoder()
    encoding.writeVarUint(awEncoder, messageAwareness)
    encoding.writeVarUint8Array(
      awEncoder,
      awarenessProtocol.encodeAwarenessUpdate(
        awareness,
        Array.from(awarenessStates.keys()),
      ),
    )
    send(conn, encoding.toUint8Array(awEncoder))
  }

  const close = () => removeConnection(conn, room)
  conn.on('close', close)
  conn.on('error', close)
}

function handleMessage(conn, room, data) {
  const { doc, conns, awareness } = room
  const decoder = decoding.createDecoder(new Uint8Array(data))
  const messageType = decoding.readVarUint(decoder)
  const encoder = encoding.createEncoder()
  let reply = false

  switch (messageType) {
    case messageSync:
      encoding.writeVarUint(encoder, messageSync)
      syncProtocol.readSyncMessage(decoder, encoder, doc, conn)
      reply = true
      break
    case messageQueryAwareness:
      encoding.writeVarUint(encoder, messageAwareness)
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(
          awareness,
          Array.from(awareness.getStates().keys()),
        ),
      )
      reply = true
      break
    case messageAwareness: {
      awarenessProtocol.applyAwarenessUpdate(
        awareness,
        decoding.readVarUint8Array(decoder),
        conn,
      )
      break
    }
    default:
      // ignore unknown message types
      break
  }

  if (reply && encoding.length(encoder) > 1) {
    send(conn, encoding.toUint8Array(encoder))
  }
}

function removeConnection(conn, room) {
  const { conns, awareness } = room
  const owned = conns.get(conn)
  if (owned) {
    awarenessProtocol.removeAwarenessStates(
      awareness,
      Array.from(owned),
      conn,
    )
    conns.delete(conn)
  }
  // Drop the room when empty to reclaim memory.
  if (conns.size === 0) {
    for (const [key, value] of rooms) {
      if (value === room) {
        value.doc.destroy()
        rooms.delete(key)
        break
      }
    }
  }
}

const wss = new WebSocketServer({ port: PORT })

wss.on('connection', (conn, req) => {
  const roomId = readRoomId(req.url || '/')
  const room = getRoom(roomId)
  conn.on('message', (data) => handleMessage(conn, room, data))
  setupConnection(conn, room)
})

wss.on('listening', () => {
  console.log(`y-websocket relay listening on ws://localhost:${PORT}`)
})

process.on('SIGINT', () => {
  for (const room of rooms.values()) {
    for (const conn of room.conns.keys()) {
      try {
        conn.close()
      } catch {
        /* ignore */
      }
    }
    room.doc.destroy()
  }
  rooms.clear()
  process.exit(0)
})
