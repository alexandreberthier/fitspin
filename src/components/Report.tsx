import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { MODELS, type ModelVariant } from '../config'
import { buildFindings, computeFrameAngles, summariseCycles } from '../lib/analysis'
import { chooseSide } from '../lib/side'
import type { ProcessResult } from '../pose/processVideo'
import { CycleSummaryView } from './CycleSummaryView'
import { Disclaimer } from './Disclaimer'
import { Findings } from './Findings'
import { VideoPlayer } from './VideoPlayer'

// recharts is large; load it only when the report is shown.
const AngleCharts = lazy(() => import('./AngleCharts').then((m) => ({ default: m.AngleCharts })))

interface Props {
  result: ProcessResult
  videoUrl: string
  fileName: string
  model: ModelVariant
  onReset: () => void
}

/** Result page: video with overlay, recommendations, averaged values and charts. */
export function Report({ result, videoUrl, fileName, model, onReset }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const side = useMemo(() => chooseSide(result.frames), [result])
  const angles = useMemo(
    () => computeFrameAngles(result.frames, side, result.width, result.height),
    [result, side],
  )
  const summary = useMemo(() => summariseCycles(angles), [angles])
  const findings = useMemo(() => buildFindings(summary), [summary])

  const seek = (time: number) => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = time
    video.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  // Date of the analysis, fixed when the report is first shown.
  const [date] = useState(() =>
    new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  )

  return (
    <article className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">Analyse-Bericht</h2>
          <p className="text-xs text-slate-500">
            {date} · {fileName} · Modell {MODELS[model].label} · ausgewertete Seite:{' '}
            {side === 'left' ? 'links' : 'rechts'}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium"
          >
            Drucken / PDF
          </button>
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 rounded-lg bg-cyan-600 px-4 text-sm font-medium text-white"
          >
            Neues Video
          </button>
        </div>
      </div>

      <section className="flex flex-col gap-2 print:hidden">
        <VideoPlayer src={videoUrl} frames={result.frames} side={side} videoRef={videoRef} />
        <p className="text-xs text-slate-500">
          Hervorgehoben ist die der Kamera zugewandte Seite (automatisch erkannt). Graue Punkte sind zu unsicher
          erkannt und fließen nicht in die Auswertung ein.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">Empfehlungen</h3>
        {findings.length > 0 ? (
          <Findings findings={findings} />
        ) : (
          <p className="rounded-lg bg-white p-4 text-sm shadow-sm">
            Für Empfehlungen braucht es mindestens 5 sicher erkannte Kurbelumdrehungen – siehe Hinweis unten.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2 break-inside-avoid">
        <h3 className="text-lg font-semibold">Gemittelte Werte</h3>
        <CycleSummaryView summary={summary} />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-lg font-semibold">Gelenkwinkel im Zeitverlauf</h3>
        <p className="text-xs text-slate-500 print:hidden">
          Senkrechte Linien: erkannte untere Totpunkte. Tippe in ein Diagramm, um im Video an diese Stelle zu
          springen.
        </p>
        <Suspense fallback={<p className="text-sm text-slate-500">Diagramme werden geladen …</p>}>
          <AngleCharts angles={angles} bdcTimes={summary.bdcTimes} onSeek={seek} />
        </Suspense>
      </section>

      <Disclaimer />
    </article>
  )
}
