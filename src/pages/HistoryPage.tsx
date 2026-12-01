import { formatDateTime, formatValue } from '../lib/format'
import { IconArrowLeft } from '../components/icons'
import { SiteHeader } from '../components/SiteHeader'
import { LABELS, ratingFor, type MetricKey, type SavedMeasurement } from '../lib/history'
import { STATUS } from '../lib/status'
import { href } from '../router'
import { BIKE_TYPES } from '../settings'

interface Props {
  history: SavedMeasurement[]
  onDelete: (id: string) => void
  onClear: () => void
}

const KEY_VALUES: MetricKey[] = ['kneeAtBdc', 'hipAtTdc', 'back']

/** All saved measurements of this browser, with the key values. */
export function HistoryPage({ history, onDelete, onClear }: Props) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 pt-2 pb-16">
        <a href={href('home')} className="-mb-2 flex w-fit items-center gap-1 text-sm text-ink-soft hover:text-ink">
          <IconArrowLeft className="h-4 w-4" />
          Startseite
        </a>
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Dein Verlauf</h1>
          <p className="mt-3 max-w-2xl text-ink-soft">
            Gespeichert sind nur die Messwerte – keine Videos – und nur in diesem Browser auf diesem Gerät.
          </p>
        </div>

        {history.length === 0 ? (
          <div className="rounded-[2rem] bg-white/80 p-6">
            <p>Noch keine Messungen gespeichert. Nach jeder Auswertung landet sie automatisch hier.</p>
            <a href={href('start')} className="btn btn-primary mt-5 h-12">
              Erste Messung starten
            </a>
          </div>
        ) : (
          <>
            <ul className="grid gap-3 lg:grid-cols-2">
              {history.map((m) => (
                <li key={m.id} className="rounded-[2rem] bg-white/80 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-lg font-bold tracking-tight">{formatDateTime(m.date)}</p>
                      <p className="text-sm text-ink-soft">
                        {m.source === 'live' ? 'Live-Aufnahme' : 'Video'}
                        {m.bikeType && BIKE_TYPES[m.bikeType] ? ` · ${BIKE_TYPES[m.bikeType]}` : ''} · {m.revolutions} Umdrehungen
                      </p>
                      {m.note && <p className="mt-1 text-sm">„{m.note}“</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(m.id)}
                      className="h-9 rounded-full border border-ink/15 px-4 text-sm hover:border-ink/40"
                    >
                      Löschen
                    </button>
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-2">
                    {KEY_VALUES.map((key) => {
                      const value = m.values[key]?.median ?? null
                      const rating = value !== null ? ratingFor(key, value, m.bikeType) : null
                      return (
                        <div key={key} className="rounded-2xl bg-cream p-3">
                          <dt className="text-xs text-ink-soft">{LABELS[key]}</dt>
                          <dd className="mt-0.5 font-display text-lg font-bold tabular-nums">
                            {formatValue(value, '°')}
                            {rating && (
                              <span className="ml-1 text-xs" aria-label={STATUS[rating].label}>
                                {STATUS[rating].icon}
                              </span>
                            )}
                          </dd>
                        </div>
                      )
                    })}
                  </dl>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Wirklich alle gespeicherten Messungen löschen?')) onClear()
              }}
              className="btn btn-secondary h-11 self-start"
            >
              Alle löschen
            </button>
          </>
        )}
      </main>
    </>
  )
}
