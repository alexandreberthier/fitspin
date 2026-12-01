import { useEffect, useState } from 'react'
import { LandingPage } from './pages/LandingPage'
import { LivePage } from './pages/LivePage'
import { PhoneCameraPage } from './pages/PhoneCameraPage'
import { ResultPage, type VideoSession } from './pages/ResultPage'
import { StartPage } from './pages/StartPage'
import { UploadPage } from './pages/UploadPage'
import { navigate, useRoute } from './router'
import { useBikeProfile, useMeasurementHistory, useModelSetting } from './settings'
import { HistoryPage } from './pages/HistoryPage'

/** Id for one analysis; randomUUID needs a secure context, which the app always has. */
const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

function App() {
  const route = useRoute()
  const [model, setModel] = useModelSetting()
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

  switch (route) {
    case 'start':
      return <StartPage model={model} onModelChange={setModel} profile={profile} onProfileChange={setProfile} />
    case 'live':
      return (
        <LivePage
          model={model}
          bikeType={profile.bikeType}
          onRecorded={(blob, name) => analyse({ id: newId(), url: URL.createObjectURL(blob), name, source: 'live', blob })}
        />
      )
    case 'video':
      return <UploadPage onSelect={(file) => analyse({ id: newId(), url: URL.createObjectURL(file), name: file.name, source: 'upload' })} />
    case 'camera':
      return <PhoneCameraPage />
    case 'history':
      return <HistoryPage history={history} onDelete={remove} onClear={clear} />
    case 'result':
      return session ? (
        <ResultPage
          session={session}
          model={model}
          profile={profile}
          onProfileChange={setProfile}
          history={history}
          onSave={save}
        />
      ) : null
    default:
      return <LandingPage />
  }
}

export default App
