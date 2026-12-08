import { useEffect, useState } from 'react'
import { ANALYSIS } from '../config'
import { FlowLayout } from '../components/FlowLayout'
import { BikePanel } from '../components/BikePanel'
import { IconCheck } from '../components/icons'
import { Report } from '../components/Report'
import { keepScreenOn } from '../pose/camera'
import { UserFacingError } from '../pose/errors'
import type { ProcessResult } from '../pose/processVideo'
import { href, navigate } from '../router'
import { formatClock, formatRemaining } from '../lib/format'
import type { SavedMeasurement } from '../lib/history'
import { RemainingTimeEstimator } from '../lib/progress'
import type { TimeWindow } from '../lib/videoWindow'
import { isBikeProfileComplete, type BikeProfile } from '../settings'

export interface VideoSession {
  /** Unique id of this analysis (used for the history). */
  id: string
  url: string
  name: string
  source: 'live' | 'upload'
  /** The video file (upload or live recording); `url` points to it for playback. */
  file: Blob
}

type State =
  | { kind: 'loading' }
  | { kind: 'detecting'; progress: number; remainingSeconds: number | null }
  | { kind: 'done'; result: ProcessResult }
  | { kind: 'error'; message: string }

interface Props {
  session: VideoSession
  profile: BikeProfile
  onProfileChange: (profile: BikeProfile) => void
  history: SavedMeasurement[]
  onSave: (entry: SavedMeasurement) => void
}

const STAGES = ['Erkennung laden', 'Bewegung erkennen', 'Winkel auswerten']

/** Steps 3 + 4: process the video, then show the report. */
export function ResultPage({ session, profile, onProfileChange, history, onSave }: Props) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [partial, setPartial] = useState<{ window: TimeWindow; duration: number } | null>(null)
  // The waiting time is a good moment to ask for the bike details (open only if something is missing).
  const [bikeOpen, setBikeOpen] = useState(() => !isBikeProfileComplete(profile))

  useEffect(() => {
    const controller = new AbortController()
    let releaseScreen = () => {}
    const run = async () => {
      setState({ kind: 'loading' })
      setPartial(null)
      const estimator = new RemainingTimeEstimator()
      // Phones would switch the screen off during a long analysis, and the browser
      // then pauses the page – keep it on until the analysis is finished.
      releaseScreen = await keepScreenOn()
      if (controller.signal.aborted) releaseScreen()
      try {
        // MediaPipe is large; it is only loaded when a video is analysed.
        const { processVideo } = await import('../pose/processVideo')
        const result = await processVideo(session.file, {
          signal: controller.signal,
          onWindow: (window, duration) => setPartial(window.end - window.start < duration ? { window, duration } : null),
          onStage: (stage) => stage === 'detecting' && setState({ kind: 'detecting', progress: 0, remainingSeconds: null }),
          onProgress: (progress) =>
            setState({
              kind: 'detecting',
              progress,
              remainingSeconds: estimator.update(progress, performance.now() / 1000),
            }),
        })
        setState({ kind: 'done', result })
      } catch (error) {
        if (controller.signal.aborted) return
        console.error(error)
        setState({
          kind: 'error',
          message:
            error instanceof UserFacingError
              ? error.message
              : 'Die Auswertung ist fehlgeschlagen. Probiere es noch einmal – am besten mit möglichst wenigen anderen offenen Tabs und Apps.',
        })
      } finally {
        releaseScreen()
      }
    }
    void run()
    return () => {
      controller.abort()
      releaseScreen()
    }
  }, [session])

  if (state.kind === 'done') {
    return (
      <FlowLayout step={3}>
        <Report
          result={state.result}
          videoUrl={session.url}
          fileName={session.name}
          canSaveVideo={session.source === 'live'}
          profile={profile}
          onProfileChange={onProfileChange}
          sessionId={session.id}
          source={session.source}
          history={history}
          onSave={onSave}
          onReset={() => navigate('start')}
          onRemeasure={() => navigate(session.source === 'live' ? 'live' : 'start')}
        />
      </FlowLayout>
    )
  }

  const stageIndex = state.kind === 'loading' ? 0 : state.kind === 'detecting' ? 1 : -1
  const progress = state.kind === 'detecting' ? state.progress : 0
  const remaining = state.kind === 'detecting' ? state.remainingSeconds : null

  return (
    <FlowLayout step={2}>
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {state.kind === 'error' ? 'Das hat nicht geklappt' : 'Einen Moment …'}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-soft">
          {state.kind === 'error'
            ? state.message
            : 'Dein Video wird jetzt Bild für Bild ausgewertet – direkt auf deinem Gerät. Lass die Seite dabei geöffnet.'}
        </p>
      </div>

      {state.kind === 'error' ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <a href={href('start')} className="btn btn-primary h-14 text-base">
            Neu starten
          </a>
        </div>
      ) : (
        <div className="rounded-[2rem] bg-white/70 p-6 lg:max-w-3xl" aria-live="polite">
          <ol className="flex flex-col gap-4">
            {STAGES.map((label, i) => {
              const done = i < stageIndex
              const active = i === stageIndex
              return (
                <li key={label} className="flex items-center gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      done ? 'bg-deep text-cream' : active ? 'bg-brand text-on-brand' : 'bg-line text-ink-soft'
                    }`}
                  >
                    {done ? <IconCheck className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={active ? 'font-semibold' : done ? '' : 'text-ink-soft'}>{label}</span>
                  {active && i === 1 && (
                    <span className="ml-auto font-display font-bold tabular-nums">{Math.round(progress * 100)} %</span>
                  )}
                </li>
              )
            })}
          </ol>
          <div
            className="mt-6 h-2.5 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label="Fortschritt der Auswertung"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="mt-4 text-sm text-ink-soft">
            {remaining !== null
              ? `Restzeit: ${formatRemaining(remaining)}`
              : 'Ausgewertet wird mit dem genauen Erkennungsmodell – je nach Gerät dauert das ein bis wenige Minuten.'}
          </p>
          {partial && (
            <p className="mt-2 text-sm text-ink-soft">
              Dein Video ist {formatClock(partial.duration)} Min. lang. Ausgewertet wird nur die Mitte (
              {formatClock(partial.window.start)}–{formatClock(partial.window.end)}) – das sind weit mehr als die nötigen{' '}
              {ANALYSIS.minRevolutions} Umdrehungen und geht deutlich schneller.
            </p>
          )}
          <a href={href('start')} className="btn btn-secondary mt-5 h-11">
            Abbrechen
          </a>
        </div>
      )}

      {state.kind !== 'error' && (
        <BikePanel
          className="lg:max-w-3xl"
          title="Während du wartest: Dein Rad"
          profile={profile}
          onChange={onProfileChange}
          open={bikeOpen}
          onOpenChange={setBikeOpen}
          hint="Damit die Hinweise zu deinem Rad passen und die App Millimeter schätzen kann. Du kannst es auch später im Ergebnis ändern."
        />
      )}
    </FlowLayout>
  )
}
