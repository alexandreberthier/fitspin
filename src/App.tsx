import { lazy, Suspense, useEffect, useState } from 'react'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { LandingPage } from './pages/LandingPage'
import type { VideoSession } from './pages/ResultPage'
import { navigate, useRoute } from './router'
import { useBikeProfile, useMeasurementHistory } from './settings'

// The landing page is in the first bundle (and pre-rendered into index.html for search engines);
// the analysis pages are loaded on demand, so the first visit stays light.
const loadStart = () => import('./pages/StartPage')
const loadLive = () => import('./pages/LivePage')
const loadUpload = () => import('./pages/UploadPage')
const loadResult = () => import('./pages/ResultPage')
const StartPage = lazy(() => loadStart().then((m) => ({ default: m.StartPage })))
const LivePage = lazy(() => loadLive().then((m) => ({ default: m.LivePage })))
const UploadPage = lazy(() => loadUpload().then((m) => ({ default: m.UploadPage })))
const ResultPage = lazy(() => loadResult().then((m) => ({ default: m.ResultPage })))
const PhoneCameraPage = lazy(() => import('./pages/PhoneCameraPage').then((m) => ({ default: m.PhoneCameraPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))

/** After the first page is shown, fetch the analysis pages in the background (no wait on "Start"). */
function usePrefetchFlow() {
  useEffect(() => {
    // Errors are ignored here – the page itself loads again (and reports) when it is opened.
    const prefetch = () => {
      for (const load of [loadStart, loadLive, loadUpload, loadResult]) load().catch(() => {})
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(prefetch, 2000)
    return () => clearTimeout(id)
  }, [])
}

/** Shown for the split second a page is still loading. */
function PageLoading() {
  return (
    <p className="mx-auto max-w-6xl px-5 py-24 text-center text-ink-soft" role="status">
      Wird geladen …
    </p>
  )
}

/** Id for one analysis; randomUUID needs a secure context, which the app always has. */
const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

function App() {
  const route = useRoute()
  usePrefetchFlow()
  const [profile, setProfile] = useBikeProfile()
  const { history, save, remove, clear } = useMeasurementHistory()
  const [session, setSession] = useState<VideoSession | null>(null)

  // Release the local video file when it is replaced or the app closes.
  useEffect(
    () => () => {
      if (session) URL.revokeObjectURL(session.url)
    },
    [session],
  )

  // The result page needs a video; e.g. after a page reload there is none.
  useEffect(() => {
    if (route === 'result' && !session) navigate('start', { replace: true })
  }, [route, session])

  const analyse = (next: VideoSession) => {
    setSession(next)
    navigate('result')
  }

  let page: React.ReactNode
  switch (route) {
    case 'start':
      page = <StartPage profile={profile} onProfileChange={setProfile} />
      break
    case 'live':
      page = (
        <LivePage
          bikeType={profile.bikeType}
          onRecorded={(blob, name) => analyse({ id: newId(), url: URL.createObjectURL(blob), name, source: 'live', file: blob })}
        />
      )
      break
    case 'video':
      page = (
        <UploadPage
          onSelect={(file) => analyse({ id: newId(), url: URL.createObjectURL(file), name: file.name, source: 'upload', file })}
        />
      )
      break
    case 'camera':
      page = <PhoneCameraPage />
      break
    case 'history':
      page = <HistoryPage history={history} onDelete={remove} onClear={clear} />
      break
    case 'privacy':
      page = <PrivacyPage />
      break
    case 'result':
      page = session ? (
        <ResultPage session={session} profile={profile} onProfileChange={setProfile} history={history} onSave={save} />
      ) : null
      break
    default:
      // Not lazy and without Suspense: shown at once and matches the pre-rendered HTML exactly.
      return (
        <AppErrorBoundary key="home">
          <LandingPage />
        </AppErrorBoundary>
      )
  }
  // key: a failed page does not block the others (e.g. after going back).
  return (
    <AppErrorBoundary key={route}>
      <Suspense fallback={<PageLoading />}>{page}</Suspense>
    </AppErrorBoundary>
  )
}

export default App
