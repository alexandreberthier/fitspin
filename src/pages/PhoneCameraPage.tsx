import { useEffect, useRef, useState } from 'react'
import { LIVE } from '../config'
import { IconCheck, IconRecord, IconSwitch } from '../components/icons'
import { Logo } from '../components/Logo'
import { SaddleGuide } from '../components/SaddleGuide'
import { isLevel, type Level } from '../lib/level'
import { requestMotionPermission, watchLevel } from '../live/deviceLevel'
import type { CameraLink } from '../live/phoneLink'
import { phoneLinkSupported, type LinkStatus } from '../live/phoneRoom'
import { cameraSupport, keepScreenOn, stopStream } from '../pose/camera'
import { UserFacingError } from '../pose/errors'
import { hashParam } from '../router'

const STATUS_TEXT: Record<LinkStatus, string> = {
  waiting: 'Warte auf den PC …',
  connecting: 'Verbinde …',
  connected: 'Verbunden – das Bild ist am PC zu sehen',
  disconnected: 'Verbindung getrennt',
  failed: 'Keine Verbindung zum PC',
}

/** Opens the phone camera; facing 'environment' = rear camera. */
async function openPhoneCamera(facing: 'environment' | 'user'): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: false,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      throw new UserFacingError('Der Kamerazugriff wurde nicht erlaubt. Erlaube ihn in den Browser-Einstellungen.')
    }
    throw error
  }
}

/** Phone side of "Handy als Kamera": streams the camera to the desktop. */
export function PhoneCameraPage() {
  const room = hashParam('raum')
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState<LinkStatus>('waiting')
  const [error, setError] = useState<string | null>(null)
  const [level, setLevel] = useState<Level | null>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  /** Width ÷ height of the camera image; the preview uses it so nothing is cut off (portrait!). */
  const [aspect, setAspect] = useState(16 / 9)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const linkRef = useRef<CameraLink | null>(null)
  const cleanupRef = useRef<(() => void)[]>([])

  useEffect(
    () => () => {
      cleanupRef.current.forEach((fn) => fn())
      linkRef.current?.stop()
      stopStream(streamRef.current)
    },
    [],
  )

  const start = async () => {
    if (!room) return
    setError(null)
    // Both permissions must be requested directly in the click handler (iOS).
    const motionAllowed = requestMotionPermission()
    try {
      const stream = await openPhoneCamera(facing)
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => {})
      }
      // The WebRTC part (Trystero) is only loaded when this feature is used.
      const { startCameraSender } = await import('../live/phoneLink')
      linkRef.current = startCameraSender(room, stream, setStatus)
      setRunning(true)
      cleanupRef.current.push(await keepScreenOn())
      if (await motionAllowed) {
        cleanupRef.current.push(
          watchLevel((reading) => {
            setLevel(reading)
            linkRef.current?.sendLevel(reading)
          }),
        )
      }
    } catch (e) {
      console.error(e)
      setError(e instanceof UserFacingError ? e.message : 'Die Kamera konnte nicht gestartet werden.')
    }
  }

  const switchCamera = async () => {
    const next = facing === 'environment' ? 'user' : 'environment'
    try {
      const stream = await openPhoneCamera(next)
      const track = stream.getVideoTracks()[0]
      await linkRef.current?.replaceVideoTrack(track)
      stopStream(streamRef.current)
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setFacing(next)
    } catch (e) {
      console.error(e)
      setError('Die andere Kamera konnte nicht geöffnet werden.')
    }
  }

  const levelOk = level ? isLevel(level, LIVE.levelToleranceDeg) : null

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col gap-5 p-5">
      <header className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
        <Logo className="h-7 text-[15px]" />
        <span className="text-ink-soft" aria-hidden="true">
          ·
        </span>
        <h1 className="text-ink-soft">Handy als Kamera</h1>
      </header>

      {!room || cameraSupport() !== 'ok' || !phoneLinkSupported() ? (
        <p role="alert" className="rounded-2xl bg-brand-soft p-5">
          {!room
            ? 'Dieser Link ist unvollständig. Scanne den QR-Code am PC bitte erneut.'
            : cameraSupport() === 'insecure'
              ? 'Die Kamera braucht eine sichere Verbindung (HTTPS). Starte die App am PC mit „npm.cmd run dev:handy“.'
              : 'Dieser Browser kann die Kamera nicht verwenden oder übertragen.'}
        </p>
      ) : (
        <>
          <div
            className="relative mx-auto w-full overflow-hidden rounded-[2rem] bg-ink"
            style={{ aspectRatio: aspect, maxWidth: `calc(60vh * ${aspect})` }}
          >
            <video
              ref={videoRef}
              muted
              playsInline
              onResize={(e) => {
                const v = e.currentTarget
                if (v.videoWidth > 16 && v.videoHeight > 16) setAspect(v.videoWidth / v.videoHeight)
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
            {running && <SaddleGuide />}
            {running && (
              <span
                className={`absolute top-3 left-3 rounded-full px-3 py-1.5 text-sm font-semibold ${
                  status === 'connected' ? 'bg-deep text-cream' : 'bg-cream text-ink'
                }`}
                role="status"
              >
                {STATUS_TEXT[status]}
              </span>
            )}
          </div>

          {!running ? (
            <>
              <p className="text-lg">
                Stell das Handy <strong>genau seitlich zum Rad</strong>, gerade und etwa auf Sattelhöhe – eine Linie im
                Bild hilft dabei. So weit weg, dass du komplett im Bild bist. Das Bild und die Auswertung siehst du dann
                am PC.
              </p>
              <button type="button" onClick={() => void start()} className="btn btn-primary h-14 text-base">
                <IconRecord className="h-5 w-5" />
                Kamera starten und verbinden
              </button>
            </>
          ) : (
            <>
              <div className="rounded-[2rem] bg-white/70 p-5">
                <h2 className="font-display text-xl font-bold tracking-tight">Wasserwaage</h2>
                {level && levelOk !== null ? (
                  <div className="mt-3 flex items-start gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        levelOk ? 'bg-deep text-cream' : 'bg-brand text-on-brand'
                      }`}
                      aria-hidden="true"
                    >
                      {levelOk ? <IconCheck className="h-4 w-4" strokeWidth={3} /> : '!'}
                    </span>
                    <div>
                      <p className="font-semibold">{levelOk ? 'Kamera steht gerade' : 'Kamera noch nicht gerade'}</p>
                      <p className="text-sm text-ink-soft">
                        Nach oben/unten geneigt: {Math.round(level.pitch)}° · Bild schief: {Math.round(level.roll)}°
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-ink-soft">Keine Lagesensor-Daten – bitte selbst gerade ausrichten.</p>
                )}
              </div>
              <button type="button" onClick={() => void switchCamera()} className="btn btn-secondary h-12">
                <IconSwitch className="h-5 w-5" />
                {facing === 'environment' ? 'Zur Frontkamera wechseln' : 'Zur Rückkamera wechseln'}
              </button>
              {status === 'failed' && (
                <p role="alert" className="rounded-2xl bg-sun-soft p-4 text-sm">
                  Die Verbindung zum PC kam nicht zustande. Gäste- und Firmen-WLANs sowie manche VPNs blockieren
                  direkte Verbindungen zwischen Geräten – probier ein anderes WLAN oder den Handy-Hotspot.
                </p>
              )}
              <p className="text-sm text-ink-soft">Lass diese Seite geöffnet und das Display an, solange du filmst.</p>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-2xl bg-brand-soft p-4 text-sm">
              {error}
            </p>
          )}
        </>
      )}
    </main>
  )
}
