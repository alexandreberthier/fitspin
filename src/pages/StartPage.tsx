import type { ModelVariant } from '../config'
import { FlowLayout } from '../components/FlowLayout'
import { IconArrowRight, IconRecord, IconUpload } from '../components/icons'
import { ModelSelect } from '../components/ModelSelect'
import { PhoneHandoff } from '../components/PhoneHandoff'
import { href } from '../router'
import { isMobileDevice } from '../settings'

interface Props {
  model: ModelVariant
  onModelChange: (model: ModelVariant) => void
}

/** Step 1: choose between live camera and video upload. */
export function StartPage({ model, onModelChange }: Props) {
  return (
    <FlowLayout step={0} back={{ route: 'home', label: 'Startseite' }}>
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Wie möchtest du aufnehmen?</h1>
        <p className="mt-3 text-lg text-ink-soft">Beide Wege führen zum selben Ergebnis.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <a
          href={href('live')}
          className="group relative flex flex-col rounded-[2rem] bg-peach p-7 transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-20px_rgba(30,27,24,0.5)]"
        >
          <span className="absolute top-6 right-6 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-cream">
            Empfohlen
          </span>
          <IconRecord className="h-10 w-10" />
          <h2 className="mt-8 font-display text-2xl font-bold tracking-tight">Live mit Kamera</h2>
          <p className="mt-2 text-ink/75">
            Kamera an, die App prüft live, ob du gut im Bild bist, und nimmt dann 20 Sekunden auf.
          </p>
          <span className="mt-6 flex items-center gap-2 font-semibold">
            Kamera starten
            <IconArrowRight className="h-5 w-5 transition group-hover:translate-x-1" strokeWidth={2} />
          </span>
        </a>

        <a
          href={href('video')}
          className="group flex flex-col rounded-[2rem] bg-butter p-7 transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-20px_rgba(30,27,24,0.5)]"
        >
          <IconUpload className="h-10 w-10" />
          <h2 className="mt-8 font-display text-2xl font-bold tracking-tight">Video hochladen</h2>
          <p className="mt-2 text-ink/75">
            Du hast schon ein Video vom Handy? Wähl es aus – es wird nur auf deinem Gerät ausgewertet.
          </p>
          <span className="mt-6 flex items-center gap-2 font-semibold">
            Video auswählen
            <IconArrowRight className="h-5 w-5 transition group-hover:translate-x-1" strokeWidth={2} />
          </span>
        </a>
      </div>

      {!isMobileDevice() && <PhoneHandoff />}

      <details className="group rounded-[1.5rem] bg-white/60 p-5">
        <summary className="cursor-pointer list-none font-semibold marker:hidden">
          <span className="flex items-center justify-between">
            Einstellungen
            <span className="text-ink-soft transition group-open:rotate-45" aria-hidden="true">
              +
            </span>
          </span>
        </summary>
        <div className="mt-4">
          <ModelSelect value={model} onChange={onModelChange} />
        </div>
      </details>
    </FlowLayout>
  )
}
