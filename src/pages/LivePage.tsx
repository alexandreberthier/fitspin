import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'
import { LIVE, PLAUSIBILITY, type ModelVariant } from '../config'
import { FlowLayout } from '../components/FlowLayout'
import { IconCheck, IconClose, IconInfo, IconRecord, IconSwitch } from '../components/icons'
import { checkAlignment, stableChecks, type AlignmentStatus, type StableChecks } from '../lib/alignment'
import { beep, createAudio } from '../lib/sound'
import {
  cameraSupport,
  fileExtension,
  keepScreenOn,
  listCameras,
  openCamera,
  startRecording,
  stopStream,
} from '../pose/camera'
import { drawSkeleton } from '../pose/drawSkeleton'
import { UserFacingError } from '../pose/errors'
import { href } from '../router'

type Phase = 'intro' | 'starting' | 'preview' | 'countdown' | 'recording' | 'saving'

interface Props {
  model: ModelVariant
  onRecorded: (video: Blob, name: string) => void
}

const NO_CHECKS: StableChecks = { personFound: false, fullBodyVisible: false, sideView: false }

const SETUP = [
  'Rad auf die Rolle stellen.',
  'Kamera genau seitlich zum Rad, auf Höhe des Tretlagers (z. B. auf Büchern oder einem Mini-Stativ) und gerade – nicht nach oben oder unten geneigt.',
  'So weit weg, dass du komplett ins Bild passt (oft 2–3 m). Bei niedriger Kamera passt im Hochformat meist mehr vom Fahrer ins Bild.',
  'Gutes Licht und eng anliegende Kleidung.',
]

/** Step 2 (live): camera preview with skeleton and set-up checks, countdown, recording. */
export function LivePage({ model, onRecorded }: Props) {
  const support = cameraSupport()
  const [phase, setPhase] = useState<Phase>('intro')
  const [error, setError] = useState<string | null>(null)
  const [detectorReady, setDetectorReady] = useState(false)
  const [checks, setChecks] = useState<StableChecks>(NO_CHECKS)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [aspect, setAspect] = useState(16 / 9)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [cameraIndex, setCameraIndex] = useState(0)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)
  const loopIdRef = useRef(0)
  const historyRef = useRef<AlignmentStatus[]>([])
  const lastTimestampRef = useRef(0)
  const lastUiUpdateRef = useRef(0)
  const timerRef = useRef(0)
  const audioRef = useRef<AudioContext | null>(null)
  const recordingRef = useRef<ReturnType<typeof startRecording> | null>(null)
  const releaseWakeLockRef = useRef<() => void>(() => {})
  /** Live detection statistics during the recording (for the quick check afterwards). */
  const recordingActiveRef = useRef(false)
  const recordStatsRef = useRef({ frames: 0, person: 0 })
  const [rejected, setRejected] = useState<{ blob: Blob; name: string } | null>(null)

  // Release camera, detector and timers when leaving the page.
  useEffect(
    () => () => {
      loopIdRef.current++
      window.clearInterval(timerRef.current)
      void recordingRef.current?.stop()
      stopStream(streamRef.current)
      landmarkerRef.current?.close()
      landmarkerRef.current = null
      void audioRef.current?.close()
      releaseWakeLockRef.current()
    },
    [],
  )

  const clearCanvas = () => {
    const canvas = canvasRef.current
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
  }

  const stopDetection = () => {
    loopIdRef.current++
    clearCanvas()
  }

  /** Runs pose detection on every new camera frame and draws the skeleton. */
  const startDetection = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!video || !canvas || !ctx) return
    const loopId = ++loopIdRef.current
    historyRef.current = []

    const schedule = () => {
      if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(step)
      else requestAnimationFrame(step)
    }
    const step = () => {
      if (loopId !== loopIdRef.current) return
      const landmarker = landmarkerRef.current
      if (landmarker && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
        // VIDEO mode needs strictly increasing timestamps.
        const timestamp = Math.max(performance.now(), lastTimestampRef.current + 1)
        lastTimestampRef.current = timestamp
        const pose = landmarker.detectForVideo(video, timestamp).landmarks[0]
        const landmarks = pose ? pose.map(({ x, y, visibility }) => ({ x, y, visibility: visibility ?? 0 })) : null
        const status = checkAlignment(landmarks, video.videoWidth / video.videoHeight)
        historyRef.current = [...historyRef.current.slice(-(LIVE.checkWindow - 1)), status]
        if (recordingActiveRef.current) {
          recordStatsRef.current.frames++
          if (status.personFound) recordStatsRef.current.person++
        }

        const rect = video.getBoundingClientRect()
        const dpr = window.devicePixelRatio || 1
        const w = Math.round(rect.width * dpr)
        const h = Math.round(rect.height * dpr)
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w
          canvas.height = h
        }
        drawSkeleton(ctx, landmarks, status.side ?? 'right')

        // Update the checklist a few times per second, not on every frame.
        const now = performance.now()
        if (now - lastUiUpdateRef.current > 200) {
          lastUiUpdateRef.current = now
          setChecks(stableChecks(historyRef.current))
        }
      }
      schedule()
    }
    schedule()
  }

  const startCamera = async (deviceId?: string) => {
    setError(null)
    setPhase('starting')
    stopDetection()
    try {
      stopStream(streamRef.current)
      const stream = await openCamera(deviceId)
      streamRef.current = stream
      // The <video> is rendered once the phase is no longer 'intro'.
      while (!videoRef.current) await new Promise(requestAnimationFrame)
      const video = videoRef.current
      video.srcObject = stream
      await video.play()
      if (video.videoWidth < 16 || video.videoHeight < 16) {
        // Happens e.g. with a covered or blocked webcam.
        throw new UserFacingError(
          'Die Kamera liefert kein Bild. Ist sie abgedeckt oder von einem anderen Programm belegt? Probier es danach noch einmal.',
        )
      }
      setAspect(video.videoWidth / video.videoHeight)
      setPhase('preview')
      setCameras(await listCameras())
      releaseWakeLockRef.current()
      releaseWakeLockRef.current = await keepScreenOn()

      if (!landmarkerRef.current) {
        const { createPoseLandmarker } = await import('../pose/landmarker')
        landmarkerRef.current = await createPoseLandmarker(model)
        setDetectorReady(true)
      }
      startDetection()
    } catch (e) {
      console.error(e)
      stopStream(streamRef.current)
      streamRef.current = null
      setError(e instanceof UserFacingError ? e.message : 'Die Kamera konnte nicht gestartet werden.')
      setPhase('intro')
    }
  }

  const switchCamera = () => {
    if (cameras.length < 2) return
    const next = (cameraIndex + 1) % cameras.length
    setCameraIndex(next)
    void startCamera(cameras[next].deviceId)
  }

  const turnOff = () => {
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    releaseWakeLockRef.current()
    setChecks(NO_CHECKS)
    setPhase('intro')
  }

  const finishRecording = async () => {
    const recording = recordingRef.current
    if (!recording) return
    recordingRef.current = null
    recordingActiveRef.current = false
    setPhase('saving')
    const blob = await recording.stop()
    beep(audioRef.current, 880, 0.15)
    window.setTimeout(() => beep(audioRef.current, 1320, 0.25), 180)
    const time = new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }).replace(/[/:]/g, '-')
    const name = `Live-Aufnahme ${time}.${fileExtension(recording.mimeType)}`

    // Quick check with the live detections: if hardly anyone was in the picture,
    // the long analysis would only end with "no result" – ask first.
    const { frames, person } = recordStatsRef.current
    if (frames >= 10 && person / frames < PLAUSIBILITY.minLivePersonShare) {
      setRejected({ blob, name })
      setPhase('preview')
      return
    }
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    onRecorded(blob, name)
  }

  const analyseAnyway = () => {
    if (!rejected) return
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    onRecorded(rejected.blob, rejected.name)
  }

  const beginRecording = () => {
    const stream = streamRef.current
    if (!stream) return
    try {
      recordingRef.current = startRecording(stream)
    } catch (e) {
      console.error(e)
      setError('Die Aufnahme konnte nicht gestartet werden. Probier es noch einmal oder lade stattdessen ein Video hoch.')
      setPhase('preview')
      return
    }
    beep(audioRef.current, 1320, 0.35)
    // Detection keeps running during the recording: it shows the skeleton and
    // warns when the rider leaves the picture. The recording itself is encoded
    // by the browser independently of this loop.
    recordStatsRef.current = { frames: 0, person: 0 }
    recordingActiveRef.current = true
    setPhase('recording')
    let left = LIVE.recordSeconds
    setSecondsLeft(left)
    timerRef.current = window.setInterval(() => {
      left -= 1
      setSecondsLeft(left)
      if (left <= 0) {
        window.clearInterval(timerRef.current)
        void finishRecording()
      }
    }, 1000)
  }

  const startCountdown = () => {
    setError(null)
    setRejected(null)
    // Audio must be created in the click handler (browser autoplay rules).
    audioRef.current ??= createAudio()
    void audioRef.current?.resume()
    setPhase('countdown')
    let left = LIVE.countdownSeconds
    setSecondsLeft(left)
    timerRef.current = window.setInterval(() => {
      left -= 1
      if (left > 0) {
        setSecondsLeft(left)
        if (left <= 3) beep(audioRef.current, 660)
      } else {
        window.clearInterval(timerRef.current)
        beginRecording()
      }
    }, 1000)
  }

  const cancelRecording = () => {
    window.clearInterval(timerRef.current)
    const recording = recordingRef.current
    recordingRef.current = null
    recordingActiveRef.current = false
    void recording?.stop() // discard
    setPhase('preview')
  }

  const cameraOn = phase !== 'intro'
  const allChecksOk = checks.personFound && checks.fullBodyVisible && checks.sideView

  return (
    <FlowLayout step={1} back={phase === 'intro' ? { route: 'start', label: 'Andere Aufnahmeart' } : undefined}>
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Live mit Kamera</h1>
        {phase === 'intro' && (
          <p className="mt-3 text-lg text-ink-soft">Bevor es losgeht, kurz alles vorbereiten:</p>
        )}
      </div>

      {phase === 'intro' && (
        <>
          <ol className="flex flex-col gap-3">
            {SETUP.map((item, i) => (
              <li key={item} className="flex items-start gap-4 rounded-2xl bg-white/70 p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-peach font-display font-bold">
                  {i + 1}
                </span>
                <span className="pt-1">{item}</span>
              </li>
            ))}
          </ol>

          {error && (
            <p role="alert" className="rounded-2xl bg-peach p-4 text-sm">
              {error}
            </p>
          )}

          {support === 'ok' ? (
            <button type="button" onClick={() => void startCamera()} className="btn btn-primary h-14 text-base">
              <IconRecord className="h-5 w-5" />
              Kamera einschalten
            </button>
          ) : (
            <div role="alert" className="rounded-2xl bg-butter p-5 text-sm">
              {support === 'insecure' ? (
                <>
                  <p className="font-semibold">Die Kamera braucht eine sichere Verbindung (HTTPS).</p>
                  <p className="mt-1">
                    Am PC funktioniert es über <code>localhost</code>. Fürs Handy die App am PC mit{' '}
                    <code>npm.cmd run dev:handy</code> starten und den QR-Code unter „Analyse starten“ scannen.
                  </p>
                </>
              ) : (
                <p className="font-semibold">
                  Dein Browser kann keine Kamera-Aufnahmen. Nutze einen aktuellen Chrome, Edge, Firefox oder
                  Safari.
                </p>
              )}
              <a href={href('video')} className="mt-3 inline-block font-semibold underline underline-offset-4">
                Stattdessen ein Video hochladen
              </a>
            </div>
          )}
        </>
      )}

      {cameraOn && (
        <>
          <div
            className="relative mx-auto w-full overflow-hidden rounded-[2rem] bg-ink"
            style={{ aspectRatio: aspect, maxWidth: `calc(65vh * ${aspect})` }}
          >
            <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
            <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

            {(phase === 'starting' || (phase === 'preview' && !detectorReady)) && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 p-5 text-sm text-cream">
                {phase === 'starting' ? 'Kamera wird gestartet …' : 'Erkennung wird geladen …'}
              </div>
            )}

            {phase === 'countdown' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/45 text-cream">
                <span className="font-display text-8xl font-bold tabular-nums sm:text-9xl">{secondsLeft}</span>
                <span className="mt-2 px-6 text-center text-lg font-semibold">
                  Aufs Rad und locker treten – gleich geht’s los.
                </span>
              </div>
            )}

            {phase === 'recording' && (
              <>
                <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-ink/70 px-3 py-1.5 text-sm font-semibold text-cream">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-coral" />
                  Aufnahme · noch {secondsLeft} s
                </div>
                <div className="absolute inset-x-0 bottom-0 h-1.5 bg-cream/25">
                  <div
                    className="h-full bg-coral transition-[width] duration-1000 ease-linear"
                    style={{ width: `${((LIVE.recordSeconds - secondsLeft) / LIVE.recordSeconds) * 100}%` }}
                  />
                </div>
              </>
            )}

            {phase === 'saving' && (
              <div className="absolute inset-0 flex items-center justify-center bg-ink/60 text-lg font-semibold text-cream">
                Aufnahme fertig – wird geprüft …
              </div>
            )}

            {/* Live status while counting down / recording */}
            {(phase === 'countdown' || phase === 'recording') && detectorReady && (
              <div
                className={`absolute top-4 right-4 rounded-full px-3 py-1.5 text-sm font-semibold ${
                  checks.fullBodyVisible ? 'bg-forest text-cream' : 'bg-coral text-ink'
                }`}
                role="status"
              >
                {checks.fullBodyVisible ? '✓ Im Bild' : checks.personFound ? 'Nicht ganz im Bild' : 'Niemand im Bild'}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-peach p-4 text-sm">
              {error}
            </p>
          )}

          {rejected && phase === 'preview' && (
            <div role="alert" className="rounded-2xl bg-peach p-5">
              <p className="font-semibold">Während der Aufnahme war kaum jemand im Bild.</p>
              <p className="mt-1 text-sm">
                Eine Auswertung würde vermutlich kein Ergebnis liefern. Prüfe die Ausrichtung und nimm noch einmal auf.
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={startCountdown} className="btn btn-dark h-12">
                  Nochmal aufnehmen
                </button>
                <button type="button" onClick={analyseAnyway} className="btn btn-secondary h-12">
                  Trotzdem auswerten
                </button>
              </div>
            </div>
          )}

          {phase === 'preview' && detectorReady && checks.personFound && !checks.fullBodyVisible && (
            <p className="rounded-2xl bg-butter p-4 text-sm">
              Tipp: Passt nicht alles ins Bild? Stell die Kamera weiter weg. Bei niedriger Kamera hilft oft auch das{' '}
              <strong>Hochformat</strong> – der Fahrer ist höher als breit.
            </p>
          )}

          {(phase === 'preview' || phase === 'starting') && (
            <div className="rounded-[2rem] bg-white/70 p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold tracking-tight">Ausrichtung</h2>
              {detectorReady ? (
                <ul className="mt-4 flex flex-col gap-3">
                  <CheckItem ok={checks.personFound} label="Person erkannt" hint="Stell dich mit dem Rad ins Bild." />
                  <CheckItem
                    ok={checks.fullBodyVisible}
                    label="Ganzer Körper im Bild"
                    hint="Kopf, Hände und Füße müssen sichtbar sein – Kamera weiter weg stellen."
                  />
                  <CheckItem
                    ok={checks.sideView}
                    label="Seitliche Ansicht"
                    hint="Kamera genau seitlich zum Rad ausrichten."
                  />
                  <li className="flex items-start gap-3">
                    <IconInfo className="mt-0.5 h-6 w-6 shrink-0 text-ink-soft" />
                    <span>
                      <span className="font-semibold">Kamera auf Tretlagerhöhe</span>
                      <span className="block text-sm text-ink-soft">
                        Das kann die App nicht prüfen – bitte selbst kontrollieren.
                      </span>
                    </span>
                  </li>
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink-soft">Die Erkennung wird geladen …</p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            {phase === 'preview' && (
              <>
                <button
                  type="button"
                  onClick={startCountdown}
                  disabled={!detectorReady}
                  className="btn btn-primary h-14 text-base sm:flex-1"
                >
                  <span className="h-3 w-3 rounded-full bg-ink" aria-hidden="true" />
                  {allChecksOk ? 'Aufnahme starten' : 'Trotzdem aufnehmen'}
                </button>
                {cameras.length > 1 && (
                  <button type="button" onClick={switchCamera} className="btn btn-secondary h-14">
                    <IconSwitch className="h-5 w-5" />
                    Kamera wechseln
                  </button>
                )}
                <button type="button" onClick={turnOff} className="btn btn-secondary h-14">
                  <IconClose className="h-5 w-5" />
                  Kamera aus
                </button>
              </>
            )}
            {(phase === 'countdown' || phase === 'recording') && (
              <button type="button" onClick={cancelRecording} className="btn btn-secondary h-14 sm:flex-1">
                <IconClose className="h-5 w-5" />
                Abbrechen
              </button>
            )}
          </div>
          {phase === 'preview' && (
            <p className="-mt-2 text-sm text-ink-soft">
              Nach dem Start hast du {LIVE.countdownSeconds} Sekunden Zeit, aufs Rad zu steigen. Dann wird{' '}
              {LIVE.recordSeconds} Sekunden aufgenommen – Pieptöne zeigen Start und Ende an.
            </p>
          )}
        </>
      )}
    </FlowLayout>
  )
}

function CheckItem({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
          ok ? 'bg-forest text-cream' : 'border-2 border-line bg-white'
        }`}
        aria-hidden="true"
      >
        {ok && <IconCheck className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span>
        <span className="font-semibold">{label}</span>
        <span className="sr-only">{ok ? ': in Ordnung' : ': noch nicht erfüllt'}</span>
        {!ok && <span className="block text-sm text-ink-soft">{hint}</span>}
      </span>
    </li>
  )
}
