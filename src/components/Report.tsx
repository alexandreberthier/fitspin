import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { MODELS, type ModelVariant } from '../config'
import { buildFindings, computeFrameAngles, summariseCycles, type Finding } from '../lib/analysis'
import { formatRange, isScaleMismatch, measurementScale, saddleHeightChange, scaleMismatch } from '../lib/adjust'
import { formatClock, formatDegrees } from '../lib/format'
import { measurementFromSummary, type SavedMeasurement } from '../lib/history'
import { chooseSide } from '../lib/side'
import { STATUS } from '../lib/status'
import type { ProcessResult } from '../pose/processVideo'
import type { BikeProfile } from '../settings'
import { Adjustments } from './Adjustments'
import { AeroSection } from './AeroSection'
import { BikeProfileForm } from './BikeProfileForm'
import { Comparison } from './Comparison'
import { CameraWarning, MetricsTable, QualityProblem, QualityStats } from './CycleSummaryView'
import { Disclaimer } from './Disclaimer'
import { Findings } from './Findings'
import { RangeBar } from './RangeBar'
import { IconArrowRight } from './icons'
import { VideoPlayer } from './VideoPlayer'

// recharts is large; load it only when the details are opened.
const AngleCharts = lazy(() => import('./AngleCharts').then((m) => ({ default: m.AngleCharts })))

interface Props {
  result: ProcessResult
  videoUrl: string
  fileName: string
  model: ModelVariant
  /** Offer "Video speichern" (live recordings exist only in memory). */
  canSaveVideo?: boolean
  profile: BikeProfile
  onProfileChange: (profile: BikeProfile) => void
  /** Identifies this analysis in the history (saving again replaces the entry). */
  sessionId: string
  source: 'live' | 'upload'
  history: SavedMeasurement[]
  onSave: (entry: SavedMeasurement) => void
  onReset: () => void
  /** Record again after adjusting the bike. */
  onRemeasure: () => void
}

/** Main message of the report, derived from the knee angle (saddle height). */
function verdict(knee: Finding | undefined): { title: string; color: string } {
  switch (knee?.rating) {
    case 'ok':
      return { title: 'Deine Sattelhöhe passt.', color: 'bg-leaf-soft' }
    case 'low':
      return { title: 'Dein Sattel ist wahrscheinlich etwas zu hoch.', color: 'bg-brand-soft' }
    case 'high':
      return { title: 'Dein Sattel ist wahrscheinlich etwas zu tief.', color: 'bg-brand-soft' }
    default:
      return { title: 'Die Sattelhöhe ließ sich nicht messen.', color: 'bg-sun-soft' }
  }
}

/** Result page: verdict first, then the individual values, the video and the details. */
export function Report({
  result,
  videoUrl,
  fileName,
  model,
  canSaveVideo,
  profile,
  onProfileChange,
  sessionId,
  source,
  history,
  onSave,
  onReset,
  onRemeasure,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const side = useMemo(() => chooseSide(result.frames), [result])
  const angles = useMemo(
    () => computeFrameAngles(result.frames, side, result.width, result.height),
    [result, side],
  )
  const summary = useMemo(() => summariseCycles(angles), [angles])
  const findings = useMemo(() => buildFindings(summary, profile.bikeType), [summary, profile.bikeType])
  const saddle = saddleHeightChange(summary, measurementScale(summary, profile)?.mmPerPx ?? null)
  const mismatch = scaleMismatch(summary, profile)
  // Date of the analysis, fixed when the report is first shown.
  const [dateIso] = useState(() => new Date().toISOString())
  const date = new Date(dateIso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const [note, setNote] = useState('')

  // Save reliable results automatically (values only) – updated when profile or note change.
  const entry = useMemo(
    () =>
      findings.length > 0
        ? measurementFromSummary(summary, profile, { id: sessionId, date: dateIso, source, fileName, note: note.trim() })
        : null,
    [findings.length, summary, profile, sessionId, dateIso, source, fileName, note],
  )
  // Only save when the content really changed (guards against re-render loops).
  const lastSavedRef = useRef('')
  useEffect(() => {
    if (!entry) return
    const json = JSON.stringify(entry)
    if (json === lastSavedRef.current) return
    lastSavedRef.current = json
    onSave(entry)
  }, [entry, onSave])

  const seek = (time: number) => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = time
    video.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const knee = findings.find((f) => f.id === 'knee')
  const rated = findings.filter((f) => f.rating === 'ok' || f.rating === 'low' || f.rating === 'high')
  const okCount = rated.filter((f) => f.rating === 'ok').length
  const main = verdict(knee)
  const kneeStatus = knee?.rating ? STATUS[knee.rating] : null

  return (
    // Large screens: report left, video with skeleton right (sticky, so chart clicks are visible).
    // Small screens: one column; the left column wrapper is "display: contents" and `order`
    // keeps the video between "Dein Rad" and the details, as before.
    <article className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start lg:gap-x-10">
      <header className="lg:col-span-2">
        <p className="text-sm text-ink-soft">
          {date} · {side === 'left' ? 'linke' : 'rechte'} Körperseite · Modell {MODELS[model].label}
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {findings.length > 0 ? 'Dein Ergebnis' : 'Keine Auswertung möglich'}
        </h1>
      </header>

      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8">
        {findings.length === 0 ? (
          <section className="rounded-[2rem] bg-brand-soft p-7 sm:p-9">
            <h2 className="font-display text-3xl font-bold tracking-tight text-balance">
              Bitte nochmal aufnehmen
            </h2>
            <p className="mt-3 max-w-xl">
              <QualityProblem summary={summary} />
            </p>
            <button type="button" onClick={onReset} className="btn btn-dark mt-6 h-12 print:hidden">
              Neue Aufnahme
              <IconArrowRight className="h-5 w-5" strokeWidth={2} />
            </button>
          </section>
        ) : (
          <section className={`rounded-[2rem] p-7 sm:p-9 ${main.color}`}>
            <p className="text-sm font-semibold">Auf einen Blick</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">{main.title}</h2>
            {knee?.metric && (
              <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-2">
                <span className="font-display text-6xl leading-none font-bold tabular-nums">
                  {formatDegrees(knee.metric.median)}
                </span>
                <span className="pb-1 text-sm">
                  Kniewinkel am unteren Totpunkt
                  <br />
                  Richtwert {knee.reference}
                </span>
                {kneeStatus && (
                  <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold">
                    <span aria-hidden="true">{kneeStatus.icon}</span>
                    {kneeStatus.label}
                  </span>
                )}
              </div>
            )}
            {knee?.metric && (
              <div className="max-w-xl">
                <RangeBar value={knee.metric.median} spread={knee.metric.sd} range={knee.range} />
              </div>
            )}
            <p className="mt-2 max-w-xl">
              {knee?.text}{' '}
              {rated.length > 0 && (
                <>
                  Insgesamt liegen <strong>{okCount} von {rated.length}</strong> bewerteten Werten im Richtwert.
                </>
              )}
            </p>
            {saddle && (
              <p className="mt-4 inline-block rounded-2xl bg-white/70 px-4 py-3 font-semibold">
                Schätzung: Sattel {formatRange(saddle)} {saddle.direction === 'up' ? 'höher' : 'tiefer'} – Details unten.
              </p>
            )}
            {knee?.source && <p className="mt-4 text-xs opacity-80">Quelle Richtwert: {knee.source}</p>}
          </section>
        )}

        <QualityStats summary={summary} />

        <CameraWarning summary={summary} />

        {isScaleMismatch(mismatch) && (
          <p className="rounded-2xl bg-sun-soft/70 p-4 text-sm">
            <strong>Hinweis zu den Millimeter-Angaben:</strong> Kurbellänge und Körpergröße ergeben unterschiedliche
            Maßstäbe (Abweichung ca. {Math.round((mismatch ?? 0) * 100)} %). Mögliche Ursachen: Die Kamera stand nicht
            genau seitlich, das Objektiv verzerrt stark (Weitwinkel) oder eine Angabe stimmt nicht. Die mm-Schätzungen
            sind dann unsicherer – die Winkel betrifft das nicht.
          </p>
        )}

        {findings.length > 0 && <Adjustments summary={summary} findings={findings} profile={profile} />}

        {findings.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Weitere Werte</h2>
            {/* The knee (saddle height) is shown in the verdict above, the back angle under Aero. */}
            <Findings findings={findings.filter((f) => f.id !== 'knee' && f.id !== 'back')} />
          </section>
        )}

        {findings.length > 0 && (
          <AeroSection summary={summary} back={findings.find((f) => f.id === 'back')} profile={profile} />
        )}

        {entry && <Comparison current={entry} history={history} />}

        {entry && (
          <label className="flex flex-col gap-1.5 rounded-[2rem] bg-white/60 p-6 print:hidden">
            <span className="font-display text-lg font-bold tracking-tight">Notiz zu dieser Messung</span>
            <input
              type="text"
              value={note}
              maxLength={80}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. „vorher“ oder „Sattel +5 mm“"
              className="h-11 rounded-full border border-ink/15 bg-white px-4"
            />
            <span className="text-xs text-ink-soft">Gespeichert im Verlauf – nur in diesem Browser, ohne Video.</span>
          </label>
        )}

        <section className="rounded-[2rem] bg-white/60 p-6 print:hidden">
          <h2 className="font-display text-2xl font-bold tracking-tight">Dein Rad</h2>
          <p className="mt-1 mb-5 text-sm text-ink-soft">
            Änderungen wirken sofort auf die Hinweise oben und werden für die nächste Messung gespeichert.
          </p>
          <BikeProfileForm value={profile} onChange={onProfileChange} />
        </section>

        <details
          className="group order-1 rounded-[2rem] bg-white/60 p-5 sm:p-6 lg:order-none"
          onToggle={(e) => setDetailsOpen(e.currentTarget.open)}
        >
          <summary className="cursor-pointer list-none font-display text-xl font-bold tracking-tight">
            <span className="flex items-center justify-between">
              Details & Diagramme
              <span className="text-2xl text-ink-soft transition group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </span>
          </summary>
          <div className="mt-5 flex flex-col gap-5">
            <MetricsTable summary={summary} />
            {detailsOpen && (
              <>
                <p className="text-sm text-ink-soft print:hidden">
                  Senkrechte Linien: erkannte untere Totpunkte. Tippe in ein Diagramm, um im Video an diese Stelle zu
                  springen.
                </p>
                <Suspense fallback={<p className="text-sm text-ink-soft">Diagramme werden geladen …</p>}>
                  <AngleCharts angles={angles} bdcTimes={summary.bdcTimes} onSeek={seek} />
                </Suspense>
              </>
            )}
          </div>
        </details>

        <div className={`order-1 grid gap-3 print:hidden lg:order-none ${canSaveVideo ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <button
            type="button"
            onClick={onRemeasure}
            className={`btn btn-primary h-14 text-base ${canSaveVideo ? 'sm:col-span-3' : 'sm:col-span-2'}`}
          >
            Eingestellt? Neu messen
          </button>
          <button type="button" onClick={onReset} className="btn btn-secondary h-12">
            Neue Analyse
          </button>
          {canSaveVideo && (
            <a href={videoUrl} download={fileName} className="btn btn-secondary h-12">
              Video speichern
            </a>
          )}
          <button type="button" onClick={() => window.print()} className="btn btn-secondary h-12">
            Drucken / PDF
          </button>
        </div>

        <div className="order-1 lg:order-none">
          <Disclaimer />
        </div>
      </div>

      <section className="flex flex-col gap-3 print:hidden lg:sticky lg:top-20">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Deine Aufnahme</h2>
        {/* Limit the height of portrait videos so the sticky column fits on the screen. */}
        <div className="mx-auto w-full" style={{ maxWidth: result.height > 0 ? `calc(60vh * ${result.width / result.height})` : undefined }}>
          <VideoPlayer src={videoUrl} frames={result.frames} side={side} videoRef={videoRef} />
        </div>
        <p className="text-sm text-ink-soft">
          Farbig hervorgehoben ist die Körperseite, die zur Kamera zeigt. Graue Punkte wurden zu unsicher erkannt und
          zählen nicht mit.
          {result.window.end - result.window.start < result.duration && (
            <>
              {' '}
              Ausgewertet wurde der Abschnitt {formatClock(result.window.start)}–{formatClock(result.window.end)} deines
              Videos; nur dort ist das Skelett eingezeichnet.
            </>
          )}
        </p>
      </section>
    </article>
  )
}
