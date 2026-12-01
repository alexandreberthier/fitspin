// Direct video link phone → desktop (WebRTC). The video flows between the two
// devices in the local network; the dev server only relays the set-up messages.
import { LIVE } from '../config'
import type { Level } from '../lib/level'
import { joinRoom, type SignalMessage } from './signaling'

/** No STUN/TURN servers: only local-network connections, nothing leaves the home network. */
const RTC_CONFIG: RTCConfiguration = { iceServers: [] }

export type LinkStatus = 'waiting' | 'connecting' | 'connected' | 'disconnected'

/** Collects ICE candidates that arrive before the remote description is set. */
function candidateBuffer(pc: () => RTCPeerConnection | null) {
  let pending: RTCIceCandidateInit[] = []
  return {
    async add(candidate: RTCIceCandidateInit) {
      const conn = pc()
      if (conn?.remoteDescription) await conn.addIceCandidate(candidate).catch(() => {})
      else pending.push(candidate)
    },
    async flush() {
      const conn = pc()
      if (!conn) return
      for (const candidate of pending) await conn.addIceCandidate(candidate).catch(() => {})
      pending = []
    },
    clear() {
      pending = []
    },
  }
}

function watchState(pc: RTCPeerConnection, onStatus: (status: LinkStatus) => void) {
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') onStatus('connected')
    else if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) onStatus('disconnected')
  }
}

export interface ViewerCallbacks {
  onStream: (stream: MediaStream) => void
  onLevel: (level: Level | null) => void
  onStatus: (status: LinkStatus) => void
}

/** Desktop side: waits for the phone in `room` and receives its video. Returns a stop function. */
export function startViewer(room: string, callbacks: ViewerCallbacks): () => void {
  let pc: RTCPeerConnection | null = null
  const candidates = candidateBuffer(() => pc)

  const handle = async (message: SignalMessage) => {
    switch (message.type) {
      case 'hello':
        channel.send({ type: 'ready' })
        break
      case 'offer': {
        pc?.close()
        candidates.clear()
        const conn = new RTCPeerConnection(RTC_CONFIG)
        pc = conn
        callbacks.onStatus('connecting')
        watchState(conn, callbacks.onStatus)
        conn.ontrack = (event) => callbacks.onStream(event.streams[0] ?? new MediaStream([event.track]))
        conn.onicecandidate = (event) => event.candidate && channel.send({ type: 'ice', candidate: event.candidate.toJSON() })
        conn.ondatachannel = (event) => {
          event.channel.onmessage = (m) => {
            try {
              callbacks.onLevel(JSON.parse(String(m.data)) as Level | null)
            } catch {
              // ignore malformed sensor messages
            }
          }
        }
        if (!message.sdp) return
        await conn.setRemoteDescription(message.sdp)
        await candidates.flush()
        await conn.setLocalDescription(await conn.createAnswer())
        if (conn.localDescription) channel.send({ type: 'answer', sdp: conn.localDescription.toJSON() })
        break
      }
      case 'ice':
        if (message.candidate) await candidates.add(message.candidate)
        break
      case 'bye':
        pc?.close()
        pc = null
        callbacks.onStatus('disconnected')
        break
    }
  }

  const channel = joinRoom(room, 'viewer', (message) => void handle(message))
  channel.send({ type: 'ready' }) // in case the phone is already waiting
  callbacks.onStatus('waiting')
  return () => {
    channel.leave()
    pc?.close()
    pc = null
  }
}

export interface CameraLink {
  /** Sends the current spirit-level reading to the desktop. */
  sendLevel: (level: Level | null) => void
  /** Switches the transmitted camera (e.g. front/back) without reconnecting. */
  replaceVideoTrack: (track: MediaStreamTrack) => Promise<void>
  stop: () => void
}

/** Phone side: offers its camera stream to the desktop waiting in `room`. */
export function startCameraSender(
  room: string,
  stream: MediaStream,
  onStatus: (status: LinkStatus) => void,
): CameraLink {
  let pc: RTCPeerConnection | null = null
  let sensors: RTCDataChannel | null = null
  let videoSender: RTCRtpSender | null = null
  const candidates = candidateBuffer(() => pc)

  const connect = async () => {
    pc?.close()
    candidates.clear()
    const conn = new RTCPeerConnection(RTC_CONFIG)
    pc = conn
    onStatus('connecting')
    watchState(conn, onStatus)
    sensors = conn.createDataChannel('sensors')
    for (const track of stream.getTracks()) {
      const sender = conn.addTrack(track, stream)
      if (track.kind === 'video') videoSender = sender
    }
    conn.onicecandidate = (event) => event.candidate && channel.send({ type: 'ice', candidate: event.candidate.toJSON() })
    await conn.setLocalDescription(await conn.createOffer())
    if (conn.localDescription) channel.send({ type: 'offer', sdp: conn.localDescription.toJSON() })
  }

  /** Local network has plenty of bandwidth: allow a high bitrate and keep the resolution. */
  const tuneQuality = async () => {
    if (!videoSender) return
    try {
      const params = videoSender.getParameters()
      params.encodings = params.encodings?.length ? params.encodings : [{}]
      params.encodings[0].maxBitrate = LIVE.phoneStreamBitrate
      params.degradationPreference = 'maintain-resolution'
      await videoSender.setParameters(params)
    } catch {
      // not supported by every browser – the default quality is used then
    }
  }

  const handle = async (message: SignalMessage) => {
    switch (message.type) {
      case 'ready':
        await connect()
        break
      case 'answer':
        if (pc && message.sdp) {
          await pc.setRemoteDescription(message.sdp)
          await candidates.flush()
          await tuneQuality()
        }
        break
      case 'ice':
        if (message.candidate) await candidates.add(message.candidate)
        break
      case 'bye':
        pc?.close()
        pc = null
        onStatus('waiting')
        break
    }
  }

  const channel = joinRoom(room, 'camera', (message) => void handle(message))
  channel.send({ type: 'hello' })
  onStatus('waiting')

  return {
    sendLevel: (level) => {
      if (sensors?.readyState === 'open') sensors.send(JSON.stringify(level))
    },
    replaceVideoTrack: async (track) => {
      await videoSender?.replaceTrack(track)
    },
    stop: () => {
      channel.leave()
      pc?.close()
      pc = null
    },
  }
}
