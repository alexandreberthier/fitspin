import { Component, type ReactNode } from 'react'

interface State {
  failed: boolean
}

/**
 * Shows a short message instead of a blank screen when a page fails to render or load.
 * Most likely cause: a new version went online while the page was open, so a page file of
 * the old version no longer exists – reloading the page fixes that.
 */
export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-5 py-24">
        <h1 className="font-display text-4xl font-bold tracking-tight">Das hat nicht geklappt</h1>
        <p className="text-lg text-ink-soft">
          Die Seite konnte nicht geladen werden. Meist hilft es, sie neu zu laden – zum Beispiel, wenn FitSpin gerade
          aktualisiert wurde.
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary h-12">
            Seite neu laden
          </button>
          {/* A full page load (no "#/…"), so the app starts fresh. */}
          <a href="/" className="btn btn-secondary h-12">
            Zur Startseite
          </a>
        </div>
      </main>
    )
  }
}
