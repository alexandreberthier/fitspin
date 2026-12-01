import { useEffect, useRef, useState } from 'react'
import { Disclaimer } from './components/Disclaimer'
import { ModelSelect } from './components/ModelSelect'
import { RecordingTips } from './components/RecordingTips'
import { Report } from './components/Report'
import { VideoPicker } from './components/VideoPicker'
import type { ModelVariant } from './config'
import { UserFacingError } from './pose/errors'
import type { ProcessResult } from './pose/processVideo'

type State =
  | { kind: 'idle' }
  | { kind: 'processing'; progress: number }
  | { kind: 'done'; result: ProcessResult }
  | { kind: 'error'; message: string }

interface SelectedVideo {
  url: string
  name: string
}

const MODEL_STORAGE_KEY = 'bike-fitting:model'

function loadModel(): ModelVariant {
  try {
    return localStorage.getItem(MODEL_STORAGE_KEY) === 'full' ? 'full' : 'heavy'
  } catch {
    return 'heavy'
  }
}

function App() {
  const [model, setModel] = useState<ModelVariant>(loadModel)
  const [video, setVideo] = useState<SelectedVideo | null>(null)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, model)
    } catch {
      // Storage may be blocked (private mode) – the choice is then just not remembered.
    }
  }, [model])

  // Release the local video file when it is replaced or the app closes.
  useEffect(
    () => () => {
      if (video) URL.revokeObjectURL(video.url)
    },
    [video],
  )

  const start = async (url: string) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setState({ kind: 'processing', progress: 0 })
    try {
      // MediaPipe is large; load it only when a video is analysed.
      const { processVideo } = await import('./pose/processVideo')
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
    setVideo({ url, name: file.name })
    void start(url)
  }

  const reset = () => {
    abortRef.current?.abort()
    setState({ kind: 'idle' })
    window.scrollTo({ top: 0 })
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-4 pb-10 text-slate-800 print:max-w-none">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold">Bike-Fitting</h1>
        <p className="text-sm text-slate-600">
          Sitzpositions-Analyse aus einem seitlichen Video. Alles läuft in deinem Browser – das Video wird nicht
          hochgeladen.
        </p>
      </header>

      {(state.kind === 'idle' || state.kind === 'error') && (
        <section className="flex flex-col gap-3">
          {state.kind === 'error' && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {state.message}
            </p>
          )}
          <VideoPicker onSelect={onSelect} />
          <ModelSelect value={model} onChange={setModel} />
          <RecordingTips />
          <Disclaimer />
        </section>
      )}

      {state.kind === 'processing' && (
        <section className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm" aria-live="polite">
          <p className="font-medium">Video wird analysiert … {Math.round(state.progress * 100)} %</p>
          <div
            className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(state.progress * 100)}
          >
            <div className="h-full bg-cyan-500 transition-[width]" style={{ width: `${state.progress * 100}%` }} />
          </div>
          <p className="text-xs text-slate-500">
            Das kann je nach Gerät und Videolänge einige Minuten dauern. Lass den Tab dabei geöffnet.
          </p>
          <button type="button" onClick={reset} className="min-h-11 self-start rounded-lg border px-4 text-sm">
            Abbrechen
          </button>
        </section>
      )}

      {state.kind === 'done' && video && (
        <Report result={state.result} videoUrl={video.url} fileName={video.name} model={model} onReset={reset} />
      )}
    </main>
  )
}

export default App
