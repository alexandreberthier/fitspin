import { AnalysePage } from './pages/AnalysePage'
import { LandingPage } from './pages/LandingPage'
import { useRoute } from './router'

function App() {
  const route = useRoute()
  return route === 'analyse' ? <AnalysePage /> : <LandingPage />
}

export default App
