// Light helpers for "Handy als Kamera" that pages can import directly.
// The WebRTC/Trystero part lives in phoneLink.ts and is only loaded when the feature is used.

export type LinkStatus = 'waiting' | 'connecting' | 'connected' | 'disconnected' | 'failed'

/** True if this browser can do WebRTC at all. */
export function phoneLinkSupported(): boolean {
  return typeof RTCPeerConnection !== 'undefined'
}

/** Random, hard-to-guess room id for one phone–desktop pairing (also the encryption password). */
export function createRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(9))
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('')
}
