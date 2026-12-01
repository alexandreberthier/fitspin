// Direct video link phone → desktop (WebRTC). The video flows directly between the two
// devices. To find each other they use Trystero: short set-up messages go through several
// public Nostr relays in parallel, encrypted with the room id as password – the relays only
// see a hashed room topic and ciphertext. This works the same locally and on a static host.
// Trystero's default STUN servers (Google, Cloudflare) help when phone and PC are not in the
// same Wi-Fi; there is no TURN relay, so networks that block direct connections can't be used.
// Load this module with `import()` only when the feature is used (Trystero is ~50 KB).
import { joinRoom, type Room } from 'trystero'
import { LIVE } from '../config'
import type { Level } from '../lib/level'
import type { LinkStatus } from './phoneRoom'

/** Namespace of this feature on the relays (part of the hashed topic). */
const APP_ID = 'fitspin-phone-camera-v1'

function openRoom(roomId: string, onStatus: (status: LinkStatus) => void): Room {
  const room = joinRoom(
    // Two devices per pairing; no identity is stored in the browser.
    { appId: APP_ID, password: roomId, maxUsers: 2, identity: 'none' },
    roomId,
  )
  room.onError((error) => {
    console.warn('[phoneLink]', error.code, error.message)
    // Relays unreachable or no direct connection possible (e.g. guest/company Wi-Fi).
    if (error.code === 'relay-failed' || error.code === 'peer-connect-failed') onStatus('failed')
  })
  return room
}

export interface ViewerCallbacks {
  onStream: (stream: MediaStream) => void
  onLevel: (level: Level | null) => void
  onStatus: (status: LinkStatus) => void
}

/** Desktop side: waits for the phone in `roomId` and receives its video. Returns a stop function. */
export function startViewer(roomId: string, callbacks: ViewerCallbacks): () => void {
  const room = openRoom(roomId, callbacks.onStatus)
  const level = room.makeAction<Level | null>('level')
  callbacks.onStatus('waiting')
  room.onPeerJoin(() => callbacks.onStatus('connecting'))
  room.onPeerStream((stream) => {
    callbacks.onStatus('connected')
    callbacks.onStream(stream)
  })
  room.onPeerLeave(() => callbacks.onStatus('disconnected'))
  level.onMessage((reading) => callbacks.onLevel(reading))
  return () => void room.leave()
}

export interface CameraLink {
  /** Sends the current spirit-level reading to the desktop. */
  sendLevel: (level: Level | null) => void
  /** Switches the transmitted camera (e.g. front/back) without reconnecting. */
  replaceVideoTrack: (track: MediaStreamTrack) => Promise<void>
  stop: () => void
}

/** Phone side: sends its camera stream to the desktop waiting in `roomId`. */
export function startCameraSender(roomId: string, stream: MediaStream, onStatus: (status: LinkStatus) => void): CameraLink {
  const room = openRoom(roomId, onStatus)
  const level = room.makeAction<Level | null>('level')
  let current = stream
  /** Latest spirit-level reading, re-sent as soon as a desktop connects. */
  let lastLevel: Level | null = null

  /** Plenty of bandwidth in a home network: allow a high bitrate and keep the resolution. */
  const tuneQuality = async (peerId: string) => {
    const sender = room
      .getPeers()
      [peerId]?.connection?.getSenders()
      .find((s) => s.track?.kind === 'video')
    if (!sender) return
    try {
      const params = sender.getParameters()
      params.encodings = params.encodings?.length ? params.encodings : [{}]
      params.encodings[0].maxBitrate = LIVE.phoneStreamBitrate
      params.degradationPreference = 'maintain-resolution'
      await sender.setParameters(params)
    } catch {
      // not supported by every browser – the default quality is used then
    }
  }

  onStatus('waiting')
  room.onPeerJoin(({ peerId }) => {
    onStatus('connecting')
    room
      .addStream(current, { target: peerId })
      .then(async () => {
        onStatus('connected')
        level.send(lastLevel, { target: peerId }).catch(() => {})
        await tuneQuality(peerId)
      })
      .catch((error) => {
        console.warn('[phoneLink] sending the camera failed', error)
        onStatus('failed')
      })
  })
  room.onPeerLeave(() => onStatus('waiting'))

  return {
    sendLevel: (reading) => {
      lastLevel = reading
      if (Object.keys(room.getPeers()).length > 0) level.send(reading).catch(() => {})
    },
    replaceVideoTrack: async (track) => {
      const old = current.getVideoTracks()[0]
      if (old && Object.keys(room.getPeers()).length > 0) await room.replaceTrack(old, track)
      // Later (re)connections get the new camera.
      current = new MediaStream([track])
    },
    stop: () => void room.leave(),
  }
}
