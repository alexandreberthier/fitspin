import { useEffect, useMemo, useRef, useState } from 'react'
import { AngleCharts } from './components/AngleCharts'
import { CycleSummaryView } from './components/CycleSummaryView'
import { Disclaimer } from './components/Disclaimer'
import { Findings } from './components/Findings'
import { ModelSelect } from './components/ModelSelect'
import { VideoPicker } from './components/VideoPicker'
import { VideoPlayer } from './components/VideoPlayer'
import type { ModelVariant } from './config'
import { buildFindings, computeFrameAngles, summariseCycles } from './lib/analysis'
import { chooseSide } from './lib/side'
import { UserFacingError } from './pose/landmarker'
import { processVideo, type ProcessResult } from './pose/processVideo'

type State =
  | { kind: 'idle' }
  | { kind: 'processing'; progress: number }
  | { kind: 'done'; result: ProcessResult }
  | { kind: 'error'; message: string }

const MODEL_STORAGE_KEY = 'bike-fitting:model'

function loadModel(): ModelVariant {
  return localStorage.getItem(MODEL_STORAGE_KEY) === 'full' ? 'full' : 'heavy'
}

function App() {
  const [model, setModel] = useState<ModelVariant>(loadModel)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => localStorage.setItem(MODEL_STORAGE_KEY, model), [model])
  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl)
  }, [videoUrl])

  const start = async (url: string) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setState({ kind: 'processing', progress: 0 })
    try {
      const result = await processVideo(url, {
        model,
        signal: controller.signal,
        onProgress: (progress) => setState({ kind: 'processing', progress }),
      })
      setState({ kind: 'done', result })
    } catch (error) {
      if (controller.signal.aborted) return
      console.error(error)
      const message =
        error instanceof UserFacingError
          ? error.message
          : 'Die Analyse ist fehlgeschlagen. Probiere ein anderes Video oder das Modell „Schnell (full)“.'
      setState({ kind: 'error', message })
    }
  }

  const onSelect = (file: File) => {
    const url = URL.createObjectURL(file)
    setVideoUrl(url)
    void start(url)
  }

  const cancel = () => {
    abortRef.current?.abort()
    setState({ kind: 'idle' })
  }

  const videoRef = useRef<HTMLVideoElement>(null)
  const result = state.kind === 'done' ? state.result : null
  const side = useMemo(() => (result ? chooseSide(result.frames) : 'right'), [result])
  const angles = useMemo(
    () => (result ? computeFrameAngles(result.frames, side, result.width, result.height) : []),
    [result, side],
  )
  const summary = useMemo(() => (angles.length ? summariseCycles(angles) : null), [angles])
  const findings = useMemo(() => (summary ? buildFindings(summary) : []), [summary])
  const seek = (time: number) => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = time
    video.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-4 text-slate-800">
      <header>
        <h1 className="text-2xl font-bold">Bike-Fitting</h1>
        <p className="text-sm text-slate-600">
          Sitzpositions-Analyse aus einem seitlichen Video. Alles läuft in deinem Browser – das Video wird nicht
          hochgeladen.
        </p>
      </header>

      {state.kind !== 'processing' && (
        <section className="flex flex-col gap-3">
          <VideoPicker onSelect={onSelect} />
          <ModelSelect value={model} onChange={setModel} />
        </section>
      )}

      {state.kind === 'processing' && (
        <section className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm">
          <p className="font-medium">Video wird analysiert … {Math.round(state.progress * 100)} %</p>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full bg-cyan-500 transition-[width]" style={{ width: `${state.progress * 100}%` }} />
          </div>
          <p className="text-xs text-slate-500">Das kann je nach Gerät und Videolänge einige Minuten dauern.</p>
          <button type="button" onClick={cancel} className="self-start rounded-lg border px-4 py-2 text-sm">
            Abbrechen
          </button>
        </section>
      )}

      {state.kind === 'error' && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {state.message}
        </p>
      )}

      {state.kind === 'done' && videoUrl && (
        <section className="flex flex-col gap-2">
          <VideoPlayer src={videoUrl} frames={state.result.frames} side={side} videoRef={videoRef} />
          <p className="text-xs text-slate-500">
            Ausgewertete Seite: <strong>{side === 'left' ? 'links' : 'rechts'}</strong> (automatisch erkannt, der
            Kamera zugewandt). Graue Punkte sind zu unsicher erkannt.
          </p>
        </section>
      )}

      {findings.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Empfehlungen</h2>
          <Findings findings={findings} />
        </section>
      )}

      {summary && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Gemittelte Werte</h2>
          <CycleSummaryView summary={summary} />
        </section>
      )}

      {summary && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Gelenkwinkel im Zeitverlauf</h2>
          <p className="text-xs text-slate-500">
            Senkrechte Linien: erkannte untere Totpunkte. Tippe in ein Diagramm, um im Video an diese Stelle zu
            springen.
          </p>
          <AngleCharts angles={angles} bdcTimes={summary.bdcTimes} onSeek={seek} />
        </section>
      )}

      <Disclaimer />
    </main>
  )
}

export default App
