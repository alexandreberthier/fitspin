// Camera access and recording helpers (browser APIs only, no extra dependencies).
import { LIVE } from '../config'
import { UserFacingError } from './errors'

export function cameraSupport(): 'ok' | 'insecure' | 'unsupported' {
  if (!window.isSecureContext) return 'insecure'
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return 'unsupported'
  return 'ok'
}

/**
 * Opens a camera. Without a deviceId the rear camera is preferred (phones);
 * desktops simply use their webcam.
 */
export async function openCamera(deviceId?: string): Promise<MediaStream> {
  const video: MediaTrackConstraints = {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: false })
  } catch (error) {
    const name = error instanceof DOMException ? error.name : ''
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new UserFacingError(
        'Der Kamerazugriff wurde nicht erlaubt. Erlaube ihn in den Browser-Einstellungen (Schloss-Symbol neben der Adresse) und versuche es erneut.',
      )
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      throw new UserFacingError('Es wurde keine Kamera gefunden.')
    }
    if (name === 'NotReadableError') {
      throw new UserFacingError('Die Kamera wird gerade von einem anderen Programm benutzt. Schließe es und versuche es erneut.')
    }
    throw error
  }
}

export async function listCameras(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices.filter((d) => d.kind === 'videoinput')
}

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((t) => t.stop())
}

/** Picks a recording format the browser supports (Safari: MP4, Chrome/Firefox: WebM). */
export function pickRecorderMimeType(): string | undefined {
  const candidates = [
    'video/mp4;codecs=avc1',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ]
  return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}

export function fileExtension(mimeType: string): string {
  return mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'
}

/** Records the stream until `stop()` is called; resolves with the video file. */
export function startRecording(stream: MediaStream): { stop: () => Promise<Blob>; mimeType: string } {
  const mimeType = pickRecorderMimeType()
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: LIVE.videoBitsPerSecond,
  })
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  }
  recorder.start(1000)
  const type = recorder.mimeType || mimeType || 'video/webm'
  return {
    mimeType: type,
    stop: () =>
      new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type }))
        if (recorder.state !== 'inactive') recorder.stop()
        else resolve(new Blob(chunks, { type }))
      }),
  }
}

/** Keeps the screen on (phones), if the browser supports it. */
export async function keepScreenOn(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock?.request('screen')
    return () => void lock?.release()
  } catch {
    return () => {}
  }
}
