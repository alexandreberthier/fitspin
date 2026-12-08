import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'
import { ANALYSIS, LIVE, PLAUSIBILITY, REFERENCE } from '../config'
import { FlowLayout } from '../components/FlowLayout'
import { IconCheck, IconClose, IconInfo, IconRecord } from '../components/icons'
import { PhoneQr, PhoneQrHelp } from '../components/PhoneHandoff'
import { SaddleGuide } from '../components/SaddleGuide'
import { checkAlignment, stableChecks, type AlignmentStatus, type StableChecks } from '../lib/alignment'
import { rate } from '../lib/analysis'
import { formatDegrees } from '../lib/format'
import { backAngle, hipAngle, kneeFlexion } from '../lib/geometry'
import { isLevel, type Level } from '../lib/level'
import { LiveRevolutionTracker, type LiveValues } from '../lib/liveCycle'
import { evaluateReadiness, ReadyHold, type Readiness } from '../lib/autoStart'
import { STATUS } from '../lib/status'
import { upperReference } from '../lib/references'
import { beep, createAudio } from '../lib/sound'
import { requestMotionPermission, watchLevel } from '../live/deviceLevel'
import { createRoomId, phoneLinkSupported, type LinkStatus } from '../live/phoneRoom'
import { isPrivateNetworkUrl } from '../lib/network'
import { usePhoneUrl } from '../live/usePhoneUrl'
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
import { LANDMARK_INDEX, type Landmark } from '../pose/landmarks'
import { explainDetectionError, UserFacingError } from '../pose/errors'
import { href } from '../router'
import { isMobileDevice, type BikeType } from '../settings'

type Phase = 'intro' | 'phone-waiting' | 'starting' | 'preview' | 'armed' | 'countdown' | 'recording' | 'saving'
type Source = 'local' | 'phone'

interface Props {
  bikeType: BikeType | null
  onRecorded: (video: Blob, name: string) => void
}

const NO_CHECKS: StableChecks = { personFound: false, fullBodyVisible: false, sideView: false }
const CAMERA_STORAGE_KEY = 'bike-fitting:camera'

const SETUP = [
  'Rad auf die Rolle stellen.',
  'Kamera genau seitlich zum Rad, im rechten Winkel – das ist für genaue Werte am wichtigsten.',
  'Etwa auf Sattelhöhe und gerade, z. B. auf einem Stuhl, Tisch oder Stativ. Die Linie im Kamerabild zeigt, wo der Sattel sein soll.',
  'So weit weg, dass du komplett ins Bild passt (oft 2–3 m). Im Hochformat passt meist mehr vom Fahrer ins Bild.',
  'Helles Licht (sonst verwischen die Füße) und eng anliegende Kleidung.',
  'Nicht die Weitwinkel-Kamera nehmen (0,5× bzw. „Ultra Wide“) – sie verzerrt die Winkel.',
]

function savedCameraId(): string | undefined {
  try {
    return localStorage.getItem(CAMERA_STORAGE_KEY) ?? undefined
  } catch {
    return undefined
  }
}

function saveCameraId(id: string | undefined) {
  try {
    if (id) localStorage.setItem(CAMERA_STORAGE_KEY, id)
  } catch {
    // not remembered then
  }
}

/** Step 2 (live): camera (own or phone) with skeleton and set-up checks, countdown, recording. */
export function LivePage({ bikeType, onRecorded }: Props) {
  const support = cameraSupport()
  const desktop = !isMobileDevice()
  const phoneOption = desktop && phoneLinkSupported()

  const [phase, setPhase] = useState<Phase>('intro')
  const [source, setSource] = useState<Source>('local')
  const [error, setError] = useState<string | null>(null)
  const [detectorReady, setDetectorReady] = useState(false)
  const [checks, setChecks] = useState<StableChecks>(NO_CHECKS)
  const [level, setLevel] = useState<Level | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [aspect, setAspect] = useState(16 / 9)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [cameraId, setCameraId] = useState<string | undefined>()
  const [room, setRoom] = useState<string | null>(null)
  const [linkStatus, setLinkStatus] = useState<LinkStatus>('waiting')
  const [rejected, setRejected] = useState<{ blob: Blob; name: string } | null>(null)
  const [liveValues, setLiveValues] = useState<LiveValues | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)
  const loopIdRef = useRef(0)
  /** Room of the current phone pairing; null = none (cancels a pairing that is still loading). */
  const phoneRoomRef = useRef<string | null>(null)
  const historyRef = useRef<AlignmentStatus[]>([])
  const lastTimestampRef = useRef(0)
  const lastUiUpdateRef = useRef(0)
  const timerRef = useRef(0)
  const audioRef = useRef<AudioContext | null>(null)
  const recordingRef = useRef<ReturnType<typeof startRecording> | null>(null)
  const releaseWakeLockRef = useRef<() => void>(() => {})
  const stopViewerRef = useRef<(() => void) | null>(null)
  const stopLevelRef = useRef<(() => void) | null>(null)
  /** Current phase for callbacks from the phone link (they outlive a single render). */
  const phaseRef = useRef<Phase>('intro')
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])
  /** Live detection statistics during the recording (for the quick check afterwards). */
  const recordingActiveRef = useRef(false)
  const recordStatsRef = useRef({ frames: 0, person: 0 })
  const trackerRef = useRef<LiveRevolutionTracker | null>(null)
  /** Auto start: armed flag, revolution count when armed, hold timer, latest level. */
  const armedRef = useRef(false)
  const armRevolutionsRef = useRef(0)
  const holdRef = useRef(new ReadyHold())
  const levelRef = useRef<Level | null>(null)
  const autoReadyRef = useRef<() => void>(() => {})
  const [readiness, setReadiness] = useState<Readiness | null>(null)
  const [holdProgress, setHoldProgress] = useState(0)
  const [autoMode, setAutoMode] = useState(false)
  useEffect(() => {
    levelRef.current = level
  }, [level])

  // Release camera, phone link, detector and timers when leaving the page.
  useEffect(
    () => () => {
      loopIdRef.current++
      phoneRoomRef.current = null
      window.clearInterval(timerRef.current)
      void recordingRef.current?.stop()
      stopStream(streamRef.current)
      stopViewerRef.current?.()
      stopLevelRef.current?.()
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
    trackerRef.current ??= new LiveRevolutionTracker()
    trackerRef.current.reset()
    setLiveValues(null)
    const tracker = trackerRef.current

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
        let pose
        try {
          pose = landmarker.detectForVideo(video, timestamp).landmarks[0]
        } catch (e) {
          // Without this the loop would just stop and the preview would silently show no skeleton.
          fail(explainDetectionError(e), 'Die Erkennung ist abgestürzt. Lade die Seite neu und probier es noch einmal.')
          return
        }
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
        if (landmarks && status.side) {
          feedTracker(tracker, landmarks, status.side, video.videoWidth, video.videoHeight, timestamp / 1000)
        }

        // Update the checklist a few times per second, not on every frame.
        const now = performance.now()
        if (now - lastUiUpdateRef.current > 200) {
          lastUiUpdateRef.current = now
          setChecks(stableChecks(historyRef.current))
          const values = tracker.values()
          setLiveValues(values)
          if (armedRef.current) {
            const nowS = timestamp / 1000
            const currentLevel = levelRef.current
            const r = evaluateReadiness({
              checks: stableChecks(historyRef.current),
              levelOk: currentLevel ? isLevel(currentLevel, LIVE.levelToleranceDeg) : null,
              revolutionsSinceArm: values.revolutions - armRevolutionsRef.current,
              cadenceRpm: values.cadenceRpm,
              secondsSinceLastBdc: values.lastBdcTime !== null ? nowS - values.lastBdcTime : null,
            })
            const fire = holdRef.current.update(r.ready, nowS)
            setReadiness(r)
            setHoldProgress(holdRef.current.progress(nowS))
            if (fire) {
              armedRef.current = false
              autoReadyRef.current()
            }
          }
        }
      }
      schedule()
    }
    schedule()
  }

  /** Shows a camera stream (own camera or phone), then loads the detector and starts it. */
  const attachStream = async (stream: MediaStream) => {
    stopDetection()
    streamRef.current = stream
    setPhase('starting')
    // The <video> is rendered once the phase is 'starting'.
    while (!videoRef.current) await new Promise(requestAnimationFrame)
    const video = videoRef.current
    video.srcObject = stream
    await video.play()
    // Remote streams may need a moment until the first frame arrives.
    for (let i = 0; i < 30 && video.videoWidth < 16; i++) await new Promise((r) => setTimeout(r, 100))
    if (video.videoWidth < 16 || video.videoHeight < 16) {
      // Happens e.g. with a covered or blocked webcam.
      throw new UserFacingError(
        'Die Kamera liefert kein Bild. Ist sie abgedeckt oder von einem anderen Programm belegt? Probier es danach noch einmal.',
      )
    }
    setAspect(video.videoWidth / video.videoHeight)
    setPhase('preview')
    releaseWakeLockRef.current()
    releaseWakeLockRef.current = await keepScreenOn()

    if (!landmarkerRef.current) {
      const { createPoseLandmarker } = await import('../pose/landmarker')
      // Fast model for the live preview; the recording is analysed with the accurate one afterwards.
      landmarkerRef.current = (await createPoseLandmarker('preview')).landmarker
      setDetectorReady(true)
    }
    startDetection()
  }

  const fail = (e: unknown, fallback: string) => {
    if (e) console.error(e)
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    stopViewerRef.current?.()
    stopViewerRef.current = null
    phoneRoomRef.current = null
    setError(e instanceof UserFacingError ? e.message : fallback)
    setPhase('intro')
  }

  /** Own camera of this device (webcam, or the phone camera when the app runs on the phone). */
  const startLocalCamera = async (deviceId?: string) => {
    setError(null)
    setSource('local')
    setPhase('starting')
    // On phones the spirit level needs permission – only possible in this click handler (iOS).
    if (!desktop && !stopLevelRef.current) {
      void requestMotionPermission().then((ok) => {
        if (ok) stopLevelRef.current = watchLevel(setLevel)
      })
    }
    try {
      stopStream(streamRef.current)
      const wanted = deviceId ?? savedCameraId()
      let stream: MediaStream
      try {
        stream = await openCamera(wanted)
      } catch (e) {
        if (!wanted || e instanceof UserFacingError) throw e
        stream = await openCamera() // remembered camera no longer available
      }
      const id = stream.getVideoTracks()[0]?.getSettings().deviceId
      setCameraId(id)
      saveCameraId(id)
      setCameras(await listCameras())
      await attachStream(stream)
    } catch (e) {
      fail(e, 'Die Kamera konnte nicht gestartet werden.')
    }
  }

  /** Phone as camera: show a QR code and wait for the phone to connect. */
  const startPhone = () => {
    setError(null)
    setSource('phone')
    setLevel(null)
    const id = createRoomId()
    phoneRoomRef.current = id
    setRoom(id)
    setLinkStatus('waiting')
    setPhase('phone-waiting')
    stopViewerRef.current?.()
    stopViewerRef.current = null
    // The WebRTC part (Trystero) is only loaded when this feature is used.
    import('../live/phoneLink')
      .then(({ startViewer }) => {
        if (phoneRoomRef.current !== id) return // cancelled or replaced meanwhile
        stopViewerRef.current = startViewer(id, {
          onStatus: (status) => {
            setLinkStatus(status)
            if ((status === 'disconnected' || status === 'failed') && phaseRef.current !== 'phone-waiting') {
              fail(null, 'Die Verbindung zum Handy wurde getrennt. Starte die Verbindung neu.')
            }
          },
          onLevel: setLevel,
          onStream: (stream) => {
            attachStream(stream).catch((e) => fail(e, 'Das Handybild konnte nicht angezeigt werden.'))
          },
        })
      })
      .catch((e) => fail(e, 'Die Verbindung zum Handy konnte nicht vorbereitet werden.'))
  }

  const turnOff = () => {
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    stopViewerRef.current?.()
    stopViewerRef.current = null
    phoneRoomRef.current = null
    releaseWakeLockRef.current()
    setChecks(NO_CHECKS)
    setRejected(null)
    setPhase('intro')
  }

  const leaveCamera = () => {
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    stopViewerRef.current?.()
    stopViewerRef.current = null
    phoneRoomRef.current = null
  }

  const finishRecording = async () => {
    const recording = recordingRef.current
    if (!recording) return
    recordingRef.current = null
    recordingActiveRef.current = false
    setPhase('saving')
    const recorded = await recording.stop()
    beep(audioRef.current, 880, 0.15)
    window.setTimeout(() => beep(audioRef.current, 1320, 0.25), 180)
    // Camera recordings cannot be seeked reliably in every browser (see makeSeekable).
    const { makeSeekable } = await import('../pose/remux')
    const blob = await makeSeekable(recorded)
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
    leaveCamera()
    onRecorded(blob, name)
  }

  const analyseAnyway = () => {
    if (!rejected) return
    leaveCamera()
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

  const startCountdown = (seconds: number = LIVE.countdownSeconds) => {
    setError(null)
    setRejected(null)
    // Audio must be created in the click handler (browser autoplay rules).
    audioRef.current ??= createAudio()
    void audioRef.current?.resume()
    setPhase('countdown')
    let left = seconds
    if (left <= 3) beep(audioRef.current, 660)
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

  /** Auto start: wait until the rider is ready, then a short countdown starts the recording. */
  const startAuto = () => {
    setError(null)
    setRejected(null)
    // Audio must be created in this click handler (browser autoplay rules).
    audioRef.current ??= createAudio()
    void audioRef.current?.resume()
    beep(audioRef.current, 880, 0.12)
    armRevolutionsRef.current = trackerRef.current?.values().revolutions ?? 0
    holdRef.current.reset()
    setReadiness(null)
    setHoldProgress(0)
    setAutoMode(true)
    armedRef.current = true
    setPhase('armed')
  }

  useEffect(() => {
    autoReadyRef.current = () => startCountdown(LIVE.autoCountdownSeconds)
  })

  const cancelRecording = () => {
    armedRef.current = false
    window.clearInterval(timerRef.current)
    const recording = recordingRef.current
    recordingRef.current = null
    recordingActiveRef.current = false
    void recording?.stop() // discard
    setPhase('preview')
  }

  const cameraOn = phase !== 'intro' && phase !== 'phone-waiting'
  const levelOk = level ? isLevel(level, LIVE.levelToleranceDeg) : null
  const allChecksOk = checks.personFound && checks.fullBodyVisible && checks.sideView && levelOk !== false

  return (
    <FlowLayout
      step={1}
      back={phase === 'intro' ? { route: 'start', label: 'Andere Aufnahmeart' } : undefined}
    >
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Live mit Kamera</h1>
        {phase === 'intro' && (
          <p className="mt-3 text-lg text-ink-soft">Bevor es losgeht, kurz alles vorbereiten:</p>
        )}
      </div>

      {phase === 'intro' && (
        <>
          <ol className="grid gap-3 lg:grid-cols-2">
            {SETUP.map((item, i) => (
              <li key={item} className="flex items-start gap-4 rounded-2xl bg-white/70 p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-display font-bold">
                  {i + 1}
                </span>
                <span className="pt-1">{item}</span>
              </li>
            ))}
          </ol>

          {error && (
            <p role="alert" className="rounded-2xl bg-brand-soft p-4 text-sm">
              {error}
            </p>
          )}

          {support === 'ok' ? (
            phoneOption ? (
              // Desktop: a webcam rarely stands exactly side-on to the bike, a phone does – so the phone
              // is the recommended camera and the webcam the alternative.
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={startPhone}
                  className="relative flex flex-col items-start rounded-[2rem] bg-brand p-6 text-left text-on-brand transition hover:bg-brand-strong"
                >
                  <span className="absolute top-5 right-5 rounded-full bg-cream px-3 py-1 text-xs font-semibold text-ink">
                    Empfohlen
                  </span>
                  <PhoneIcon />
                  <span className="mt-4 font-display text-xl font-bold tracking-tight">Handy als Kamera</span>
                  <span className="mt-1 text-sm">
                    Dein Handy filmt von der Seite, Bild und Auswertung siehst du hier am Bildschirm – ideal, wenn der
                    PC vor dem Rad steht. Verbindung per QR-Code.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void startLocalCamera()}
                  className="flex flex-col items-start rounded-[2rem] bg-sun-soft p-6 text-left transition hover:brightness-95"
                >
                  <IconRecord className="h-8 w-8" />
                  <span className="mt-4 font-display text-xl font-bold tracking-tight">Webcam verwenden</span>
                  <span className="mt-1 text-sm text-ink/80">
                    Nur sinnvoll, wenn die Webcam genau seitlich zum Rad stehen kann (z. B. Laptop auf einem Stuhl
                    neben dem Rad).
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void startLocalCamera()}
                className="flex flex-col items-start rounded-[2rem] bg-brand p-6 text-left text-on-brand transition hover:bg-brand-strong"
              >
                <IconRecord className="h-8 w-8" />
                <span className="mt-4 font-display text-xl font-bold tracking-tight">
                  {desktop ? 'Webcam verwenden' : 'Kamera einschalten'}
                </span>
                <span className="mt-1 text-sm">
                  {desktop ? 'Kamera dieses Computers – auswählbar, falls du mehrere hast.' : 'Kamera dieses Handys.'}
                </span>
              </button>
            )
          ) : (
            <div role="alert" className="rounded-2xl bg-sun-soft p-5 text-sm">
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

      {phase === 'phone-waiting' && room && (
        <PhoneWaiting room={room} status={linkStatus} onCancel={turnOff} />
      )}

      {cameraOn && (
        // Large screens: camera image left, checks and buttons right – both visible from the bike.
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <div
              className="relative mx-auto w-full overflow-hidden rounded-[2rem] bg-ink"
              style={{ aspectRatio: aspect, maxWidth: `calc(65vh * ${aspect})` }}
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
              <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
              {phase === 'preview' && <SaddleGuide />}

              {(phase === 'starting' || (phase === 'preview' && !detectorReady)) && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 p-5 text-sm text-cream">
                  {phase === 'starting' ? 'Kamera wird gestartet …' : 'Erkennung wird geladen …'}
                </div>
              )}

              {phase === 'countdown' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/45 text-cream">
                  <span className="font-display text-8xl font-bold tabular-nums sm:text-9xl">{secondsLeft}</span>
                  <span className="mt-2 px-6 text-center text-lg font-semibold">
                    {autoMode ? 'Weiter treten – gleich geht’s los.' : 'Aufs Rad und locker treten – gleich geht’s los.'}
                  </span>
                </div>
              )}

              {phase === 'recording' && (
                <>
                  <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-ink/70 px-3 py-1.5 text-sm font-semibold text-cream">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand" />
                    Aufnahme · noch {secondsLeft} s
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-cream/25">
                    <div
                      className="h-full bg-brand transition-[width] duration-1000 ease-linear"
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

              {phase === 'armed' && <ArmedOverlay readiness={readiness} holdProgress={holdProgress} />}

              {/* Live values per revolution (preview only – exact values come from the analysis) */}
              {(phase === 'preview' || phase === 'armed' || phase === 'recording') && liveValues && liveValues.revolutions > 0 && (
                <LiveValuesBar values={liveValues} bikeType={bikeType} />
              )}

              {/* Live status while counting down / recording */}
              {(phase === 'countdown' || phase === 'recording') && detectorReady && (
                <div
                  className={`absolute top-4 right-4 rounded-full px-3 py-1.5 text-sm font-semibold ${
                    checks.fullBodyVisible ? 'bg-deep text-cream' : 'bg-brand text-on-brand'
                  }`}
                  role="status"
                >
                  {checks.fullBodyVisible ? '✓ Im Bild' : checks.personFound ? 'Nicht ganz im Bild' : 'Niemand im Bild'}
                </div>
              )}
            </div>

            {phase === 'preview' && source === 'local' && cameras.length > 1 && (
              <label className="flex flex-col gap-1.5 text-sm font-semibold sm:flex-row sm:items-center sm:gap-3">
                Kamera
                <select
                  value={cameraId ?? ''}
                  onChange={(e) => void startLocalCamera(e.target.value)}
                  className="h-11 rounded-full border border-ink/15 bg-white px-4 font-normal sm:flex-1"
                >
                  {cameras.map((camera, i) => (
                    <option key={camera.deviceId || i} value={camera.deviceId}>
                      {camera.label || `Kamera ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-col gap-6">
            {error && (
              <p role="alert" className="rounded-2xl bg-brand-soft p-4 text-sm">
                {error}
              </p>
            )}

            {rejected && phase === 'preview' && (
              <div role="alert" className="rounded-2xl bg-brand-soft p-5">
                <p className="font-semibold">Während der Aufnahme war kaum jemand im Bild.</p>
                <p className="mt-1 text-sm">
                  Eine Auswertung würde vermutlich kein Ergebnis liefern. Prüfe die Ausrichtung und nimm noch einmal auf.
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row lg:flex-col">
                  <button type="button" onClick={startAuto} className="btn btn-dark h-12">
                    Nochmal aufnehmen
                  </button>
                  <button type="button" onClick={analyseAnyway} className="btn btn-secondary h-12">
                    Trotzdem auswerten
                  </button>
                </div>
              </div>
            )}

            {phase === 'preview' && detectorReady && checks.personFound && !checks.fullBodyVisible && (
              <p className="rounded-2xl bg-sun-soft p-4 text-sm">
                Tipp: Passt nicht alles ins Bild? Stell die Kamera weiter weg. Oft hilft auch das{' '}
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
                    {level && levelOk !== null && (
                      <CheckItem
                        ok={levelOk}
                        label="Kamera gerade"
                        hint={`Nach oben/unten geneigt: ${Math.round(level.pitch)}° · Bild schief: ${Math.round(level.roll)}° – Handy senkrecht und gerade ausrichten.`}
                      />
                    )}
                    <li className="flex items-start gap-3">
                      <IconInfo className="mt-0.5 h-6 w-6 shrink-0 text-ink-soft" />
                      <span>
                        <span className="font-semibold">Sattel etwa auf der Linie im Bild</span>
                        <span className="block text-sm text-ink-soft">
                          Nur eine Hilfe – ein paar Zentimeter höher oder tiefer sind kein Problem.
                        </span>
                      </span>
                    </li>
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-ink-soft">Die Erkennung wird geladen …</p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              {phase === 'preview' && (
                <>
                  <button
                    type="button"
                    onClick={startAuto}
                    disabled={!detectorReady}
                    className="btn btn-primary h-14 text-base sm:flex-1 lg:flex-none"
                  >
                    <span className="h-3 w-3 rounded-full bg-current" aria-hidden="true" />
                    Starten, sobald ich bereit bin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoMode(false)
                      startCountdown()
                    }}
                    disabled={!detectorReady}
                    className="btn btn-secondary h-14"
                  >
                    {allChecksOk ? 'Sofort aufnehmen' : 'Trotzdem sofort aufnehmen'}
                  </button>
                  <button type="button" onClick={turnOff} className="btn btn-secondary h-14">
                    <IconClose className="h-5 w-5" />
                    {source === 'phone' ? 'Handy trennen' : 'Kamera aus'}
                  </button>
                </>
              )}
              {(phase === 'armed' || phase === 'countdown' || phase === 'recording') && (
                <button type="button" onClick={cancelRecording} className="btn btn-secondary h-14 sm:flex-1 lg:flex-none">
                  <IconClose className="h-5 w-5" />
                  Abbrechen
                </button>
              )}
            </div>
            {phase === 'preview' && (
              <p className="-mt-2 text-sm text-ink-soft">
                Nach dem Klick steigst du in Ruhe aufs Rad. Die Aufnahme ({LIVE.recordSeconds} s) startet automatisch,
                sobald du gut im Bild bist und gleichmäßig trittst – Pieptöne zeigen Start und Ende an. „Sofort aufnehmen“
                startet stattdessen nach {LIVE.countdownSeconds} Sekunden Countdown.
              </p>
            )}
          </div>
        </div>
      )}
    </FlowLayout>
  )
}

/** After this long without a phone, tips for a failing connection are shown. */
const PHONE_HELP_AFTER_MS = 30_000

/** QR code for the phone and connection status while waiting. */
function PhoneWaiting({ room, status, onCancel }: { room: string; status: LinkStatus; onCancel: () => void }) {
  const url = usePhoneUrl(`${href('camera')}?raum=${room}`)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), PHONE_HELP_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [room])
  const sameWifiRequired = url.kind === 'ready' && isPrivateNetworkUrl(url.url)
  return (
    <section className="grid gap-6 rounded-[2rem] bg-white/70 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
      <PhoneQr state={url} className="h-52 w-52" />
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Handy verbinden</h2>
        {url.kind === 'ready' && (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-soft">
            <li>
              {sameWifiRequired
                ? 'Handy ins selbe WLAN wie diesen PC.'
                : 'Am besten ist das Handy im selben WLAN wie dieser PC – das Bild kommt dann schneller und stabiler an.'}
            </li>
            <li>QR-Code mit der Handy-Kamera scannen.</li>
            <li>Am Handy „Kamera starten und verbinden“ tippen.</li>
          </ol>
        )}
        <PhoneQrHelp state={url} />
        <p className="mt-4 flex items-center gap-2 text-sm font-semibold" role="status">
          <span
            className={`h-2.5 w-2.5 rounded-full ${status === 'connecting' ? 'animate-pulse bg-brand' : 'bg-line'}`}
          />
          {status === 'connecting'
            ? 'Verbinde mit dem Handy …'
            : status === 'failed'
              ? 'Die Verbindung kam nicht zustande.'
              : 'Warte auf das Handy …'}
        </p>
        {(status === 'failed' || (slow && status === 'waiting')) && (
          <div className="mt-3 rounded-2xl bg-sun-soft p-4 text-sm">
            <p className="font-semibold">Klappt die Verbindung nicht?</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>Am Handy „Kamera starten und verbinden“ getippt und die Seite offen gelassen?</li>
              <li>Gäste- und Firmen-WLANs sowie manche VPNs blockieren direkte Verbindungen zwischen Geräten – dann ein anderes WLAN oder den Handy-Hotspot probieren.</li>
              <li>Oder ohne PC: QR-Code unter „Analyse starten“ scannen und alles direkt am Handy machen.</li>
            </ul>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-soft">
          Für den Verbindungsaufbau tauschen Handy und PC kurz verschlüsselte Verbindungsdaten über öffentliche
          Vermittlungsserver aus. Das Video selbst geht direkt vom Handy zum PC – nicht über einen Server.
        </p>
        <button type="button" onClick={onCancel} className="btn btn-secondary mt-4 h-11">
          Abbrechen
        </button>
      </div>
    </section>
  )
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" strokeLinecap="round" />
    </svg>
  )
}

function CheckItem({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
          ok ? 'bg-deep text-cream' : 'border-2 border-line bg-white'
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

/** Feeds the live per-revolution tracker with the angles of the camera-facing side. */
function feedTracker(
  tracker: LiveRevolutionTracker,
  landmarks: Landmark[],
  side: 'left' | 'right',
  width: number,
  height: number,
  time: number,
) {
  const idx = LANDMARK_INDEX[side]
  const px = (i: number) => {
    const p = landmarks[i]
    return p && p.visibility >= ANALYSIS.minVisibility ? { x: p.x * width, y: p.y * height } : null
  }
  const hip = px(idx.hip)
  const knee = px(idx.knee)
  const ankle = px(idx.ankle)
  if (!hip || !knee || !ankle) return
  const shoulder = px(idx.shoulder)
  const shank = Math.hypot(knee.x - ankle.x, knee.y - ankle.y)
  tracker.push(
    {
      time,
      ankleY: ankle.y,
      knee: kneeFlexion(hip, knee, ankle),
      hip: shoulder ? hipAngle(shoulder, hip, knee) : null,
      back: shoulder ? backAngle(hip, shoulder) : null,
    },
    PLAUSIBILITY.minAnkleTravelToShank * shank,
  )
}

/** Live values of the last revolutions, shown on top of the camera picture. */
function LiveValuesBar({ values, bikeType }: { values: LiveValues; bikeType: BikeType | null }) {
  const ratingOf = (metric: 'hip' | 'back', value: number | null) => {
    const ref = upperReference(metric, bikeType)
    return value !== null && ref ? rate(value, ref.range) : null
  }
  const items: { label: string; value: number | null; rating: ReturnType<typeof rate> | null }[] = [
    {
      label: 'Knie unten',
      value: values.kneeAtBdc,
      rating: values.kneeAtBdc !== null ? rate(values.kneeAtBdc, REFERENCE.kneeFlexionAtBdc) : null,
    },
    {
      label: 'Hüfte oben',
      value: values.hipAtTdc,
      rating: ratingOf('hip', values.hipAtTdc),
    },
    {
      label: 'Rücken',
      value: values.back,
      rating: ratingOf('back', values.back),
    },
  ]
  return (
    <div className="absolute inset-x-3 bottom-4 flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
      <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-on-brand">LIVE</span>
      {items.map(({ label, value, rating }) => (
        <span key={label} className="rounded-full bg-ink/75 px-3 py-1 font-semibold whitespace-nowrap text-cream">
          {label} {value !== null ? formatDegrees(value) : '–'}
          {rating && <span className="ml-1" aria-label={STATUS[rating].label}>{STATUS[rating].icon}</span>}
        </span>
      ))}
    </div>
  )
}

const READINESS_TEXT: Record<'person' | 'body' | 'side' | 'level' | 'pedal', { title: string; hint: string }> = {
  person: { title: 'Steig aufs Rad', hint: 'Sobald du im Bild bist, geht es weiter.' },
  body: { title: 'Noch nicht ganz im Bild', hint: 'Kopf, Hände und Füße müssen zu sehen sein.' },
  side: { title: 'Kamera nicht seitlich', hint: 'Kamera genau seitlich zum Rad ausrichten.' },
  level: { title: 'Kamera nicht gerade', hint: 'Handy senkrecht und gerade ausrichten.' },
  pedal: { title: 'Locker lostreten', hint: 'Gleichmäßig in deinem normalen Tempo.' },
}

/** Large status that can be read from the bike while waiting for the auto start. */
function ArmedOverlay({ readiness, holdProgress }: { readiness: Readiness | null; holdProgress: number }) {
  const ready = readiness?.ready === true
  const text = readiness && !readiness.ready ? READINESS_TEXT[readiness.reason] : null
  const progress = ready ? holdProgress : readiness && !readiness.ready && readiness.reason === 'pedal' ? readiness.pedalProgress : 0
  return (
    <div className="absolute inset-x-3 top-3 rounded-[1.5rem] bg-ink/80 p-4 text-cream sm:inset-x-6 sm:top-6 sm:p-6" role="status" aria-live="polite">
      <p className="text-xs font-semibold tracking-wide uppercase opacity-80">Automatischer Start</p>
      <p className="mt-1 font-display text-3xl leading-tight font-bold sm:text-5xl">
        {ready ? 'Alles passt – weiter treten' : (text?.title ?? 'Bereit machen …')}
      </p>
      <p className="mt-1 text-sm sm:text-lg">
        {ready ? 'Die Aufnahme startet gleich.' : (text?.hint ?? 'Die Aufnahme startet automatisch.')}
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-cream/25">
        <div className="h-full rounded-full bg-sun transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  )
}
