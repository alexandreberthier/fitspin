// Switchboard between phone and desktop, via Vite's dev WebSocket
// (see phoneSignaling() in vite.config.ts). Only available while the app runs
// on the dev server – a static build has no server to relay messages.

export type Role = 'viewer' | 'camera'

export interface SignalMessage {
  room: string
  from?: Role
  type: 'hello' | 'ready' | 'offer' | 'answer' | 'ice' | 'bye' | 'leave'
  sdp?: RTCSessionDescriptionInit
  candidate?: RTCIceCandidateInit
}

const EVENT = 'bike:signal'

export function signalingAvailable(): boolean {
  return !!import.meta.hot
}

/** Random, hard-to-guess room id for one phone–desktop pairing. */
export function createRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('')
}

export interface RoomConnection {
  send: (message: Omit<SignalMessage, 'room' | 'from'>) => void
  leave: () => void
}

/** Joins a room; `onMessage` receives the messages of the other side only. */
export function joinRoom(room: string, role: Role, onMessage: (message: SignalMessage) => void): RoomConnection {
  const hot = import.meta.hot
  if (!hot) throw new Error('Signaling is only available on the dev server.')
  const handler = (payload: unknown) => {
    const message = payload as SignalMessage
    if (message?.room === room && message.from !== role) onMessage(message)
  }
  hot.on(EVENT, handler)
  const send: RoomConnection['send'] = (message) => hot.send(EVENT, { ...message, room, from: role })
  return {
    send,
    leave: () => {
      send({ type: 'leave' })
      hot.off(EVENT, handler)
    },
  }
}
