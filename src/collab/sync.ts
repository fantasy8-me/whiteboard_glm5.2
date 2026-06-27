import { WebsocketProvider } from 'y-websocket'
import type { WhiteboardDoc } from './yjsDoc'

/**
 * Resolve the relay WebSocket URL. In dev the Vite server and the relay run on
 * different ports, so default to ws://<host>:1234. Override with
 * VITE_WS_URL (e.g. wss://relay.example.com) for production.
 */
export function getWsUrl(): string {
  const override = import.meta.env.VITE_WS_URL as string | undefined
  if (override) return override.replace(/\/$/, '')
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.hostname}:1234`
}

/**
 * Connect the doc to the y-websocket relay for the given room. The provider
 * auto-reconnects on disconnect and resyncs state on reconnect. Remote updates
 * flow into the Y.Doc, which the existing observeDeep subscription turns into
 * canvas redraws.
 */
export function attachSync(
  doc: WhiteboardDoc,
  roomId: string,
): WebsocketProvider {
  const url = getWsUrl()
  // roomname "room/<id>" => the client opens ws://host/room/<id>, matching the
  // server's path-based room routing.
  const provider = new WebsocketProvider(url, `room/${roomId}`, doc.ydoc)
  return provider
}
