import type { ReactNode } from 'react'
import { REFERENCE } from '../config'
import { CyclistIllustration } from '../components/CyclistIllustration'
import {
  IconArrowRight,
  IconCheck,
  IconInfo,
  IconLock,
  IconRecord,
  IconResult,
  IconSetup,
} from '../components/icons'
import { SiteHeader } from '../components/SiteHeader'
import { href } from '../router'

const STEPS = [
  {
    icon: IconSetup,
    title: 'Aufstellen',
    text: 'Rad auf die Rolle, Handy oder Webcam genau seitlich auf Höhe des Tretlagers.',
  },
  {
    icon: IconRecord,
    title: 'Filmen',
    text: 'Etwa 20 Sekunden locker treten – live mit der Kamera oder als Video hochladen.',
  },
  {
    icon: IconResult,
    title: 'Ergebnis',
    text: 'Deine Gelenkwinkel, der Vergleich mit Richtwerten und verständliche Hinweise.',
  },
]

const range = (r: { min: number; max: number }) => `${r.min}–${r.max}°`

const MEASUREMENTS = [
  {
    title: 'Kniewinkel unten',
    text: 'Zeigt, ob deine Sattelhöhe passt.',
    value: range(REFERENCE.kneeFlexionAtBdc),
  },
  {
    title: 'Hüftwinkel oben',
    text: 'Wie offen oder gestreckt du auf dem Rennrad sitzt.',
    value: range(REFERENCE.hipAngleAtTdc),
  },
  {
    title: 'Fußstellung unten',
    text: 'Wie stark die Fußspitze nach unten zeigt.',
    value: range(REFERENCE.anklePlantarflexionAtBdc),
  },
  {
    title: 'Schulterwinkel',
    text: 'Winkel zwischen Rumpf und Oberarm.',
    value: `ca. ${REFERENCE.shoulderAngleTarget}°`,
  },
]

const NOTES = [
  {
    title: '2D-Messung',
    text: 'Die Genauigkeit hängt von der Kameraposition ab. Genau seitlich und auf Tretlagerhöhe filmen.',
  },
  {
    title: 'Richtwerte, keine Diagnose',
    text: 'Die Hinweise sind Orientierung für Hobby-Radfahrer, keine medizinische Aussage.',
  },
  {
    title: 'Bei Schmerzen zum Profi',
    text: 'Wenn etwas wehtut, lass dich von einem professionellen Bike-Fitter beraten.',
  },
]

function Section({ id, children, className = '' }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`mx-auto max-w-5xl px-5 py-16 sm:py-24 ${className}`}>
      {children}
    </section>
  )
}

function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-medium text-accent">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-neutral-600">{text}</p>}
    </div>
  )
}

export function LandingPage() {
  const scrollToSteps = () => document.getElementById('so-gehts')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 pt-12 pb-16 sm:pt-20 md:grid-cols-[1.1fr_1fr] md:pb-24">
          <div>
            <p className="text-sm text-neutral-500">Kostenlos · ohne Anmeldung · läuft im Browser</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              Sitzt du richtig auf dem Rad?
            </h1>
            <p className="mt-6 text-lg text-neutral-600">
              Film dich etwa 20 Sekunden von der Seite, während du auf der Rolle trittst. Die App erkennt deine
              Gelenke, misst die Winkel und zeigt dir, ob Sattelhöhe und Haltung im empfohlenen Bereich liegen.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href={href('analyse')} className="btn btn-primary">
                Analyse starten
                <IconArrowRight className="h-4 w-4" />
              </a>
              <button type="button" onClick={scrollToSteps} className="btn btn-secondary">
                So funktioniert’s
              </button>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-neutral-500">
              <IconLock className="h-4 w-4" />
              Dein Video verlässt nie dein Gerät.
            </p>
          </div>
          <div className="rounded-3xl bg-neutral-50 p-6 sm:p-10">
            <CyclistIllustration className="h-auto w-full" />
          </div>
        </div>

        {/* How it works */}
        <div className="border-t border-neutral-100">
          <Section id="so-gehts">
            <SectionTitle eyebrow="So funktioniert’s" title="In drei Schritten zum Ergebnis" />
            <ol className="mt-12 grid gap-10 sm:grid-cols-3">
              {STEPS.map(({ icon: StepIcon, title, text }, i) => (
                <li key={title}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <StepIcon className="h-5 w-5" />
                    </span>
                    <span className="text-sm text-neutral-400 tabular-nums">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-neutral-600">{text}</p>
                </li>
              ))}
            </ol>
          </Section>
        </div>

        {/* What is measured */}
        <div className="border-t border-neutral-100">
          <Section>
            <SectionTitle
              eyebrow="Messung"
              title="Was die App misst"
              text="Vier Winkel, gemittelt über mehrere Kurbelumdrehungen und jeweils mit einem gängigen Richtwert verglichen."
            />
            <ul className="mt-10 divide-y divide-neutral-100 border-y border-neutral-100">
              {MEASUREMENTS.map(({ title, text, value }) => (
                <li key={title} className="flex items-baseline justify-between gap-6 py-5">
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-neutral-600">{text}</p>
                  </div>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block text-xs text-neutral-400">Richtwert</span>
                    <span className="text-lg font-medium">{value}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        {/* Privacy */}
        <div className="mx-auto max-w-5xl px-5">
          <div className="grid gap-8 rounded-3xl bg-neutral-50 p-8 sm:p-12 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <IconLock className="h-7 w-7 text-accent" />
              <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Dein Video bleibt bei dir</h2>
              <p className="mt-3 max-w-xl text-neutral-600">
                Die komplette Analyse läuft in deinem Browser. Es gibt keinen Server, an den etwas geschickt wird.
              </p>
            </div>
            <ul className="flex flex-col gap-3 text-sm">
              {['Kein Upload', 'Keine Anmeldung', 'Am Handy und am PC'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <IconCheck className="h-4 w-4 text-accent" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Limits */}
        <Section>
          <SectionTitle eyebrow="Gut zu wissen" title="Was die App kann – und was nicht" />
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {NOTES.map(({ title, text }) => (
              <div key={title}>
                <IconInfo className="h-5 w-5 text-neutral-400" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-neutral-600">{text}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* Final call to action */}
        <div className="border-t border-neutral-100">
          <Section className="text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Bereit für deine Analyse?</h2>
            <p className="mx-auto mt-4 max-w-md text-neutral-600">
              Du brauchst nur dein Rad auf der Rolle und ein Handy oder eine Webcam.
            </p>
            <a href={href('analyse')} className="btn btn-primary mt-8">
              Analyse starten
              <IconArrowRight className="h-4 w-4" />
            </a>
          </Section>
        </div>
      </main>

      <footer className="border-t border-neutral-100">
        <div className="mx-auto max-w-5xl px-5 py-8 text-sm text-neutral-500">
          Bike-Fitting · Richtwerte für Hobby-Radfahrer, keine medizinische Beratung.
        </div>
      </footer>
    </>
  )
}
