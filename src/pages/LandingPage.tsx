import { REFERENCE } from '../config'
import { CyclistIllustration } from '../components/CyclistIllustration'
import { IconArrowRight, IconCheck, IconLock, IconRecord, IconResult, IconSetup } from '../components/icons'
import { SiteHeader } from '../components/SiteHeader'
import { href } from '../router'

const STEPS = [
  {
    icon: IconSetup,
    title: 'Aufstellen',
    text: 'Rad auf die Rolle, Handy oder Webcam genau seitlich daneben – etwa auf Sattelhöhe.',
    color: 'bg-brand-soft',
  },
  {
    icon: IconRecord,
    title: 'Treten & filmen',
    text: 'Etwa 20 Sekunden locker treten – live mit der Kamera oder als Video hochladen.',
    color: 'bg-sun-soft',
  },
  {
    icon: IconResult,
    title: 'Ergebnis ansehen',
    text: 'Deine Gelenkwinkel, verglichen mit Richtwerten – mit klaren Hinweisen, was du anpassen kannst.',
    color: 'bg-leaf-soft',
  },
]

const range = (r: { min: number; max: number }) => `${r.min}–${r.max}°`

const MEASUREMENTS = [
  { title: 'Knie unten', text: 'Passt deine Sattelhöhe?', value: range(REFERENCE.kneeFlexionAtBdc), dot: 'bg-brand' },
  {
    title: 'Hüfte oben',
    text: 'Wie offen oder gestreckt sitzt du?',
    value: range(REFERENCE.hipAngleAtTdc),
    dot: 'bg-deep',
  },
  {
    title: 'Fuß unten',
    text: 'Wie stark zeigt die Fußspitze nach unten?',
    value: range(REFERENCE.anklePlantarflexionAtBdc),
    dot: 'bg-sun',
  },
  {
    title: 'Schulter',
    text: 'Winkel zwischen Rumpf und Oberarm.',
    value: `ca. ${REFERENCE.shoulderAngleTarget}°`,
    dot: 'bg-ink-soft',
  },
]

const FAQ = [
  {
    q: 'Brauche ich eine Rolle?',
    a: 'Ja. Auf der Rolle trittst du gleichmäßig und die Kamera steht fest – nur so lassen sich die Winkel über viele Kurbelumdrehungen vergleichen. Ein einfacher Rollentrainer reicht völlig.',
  },
  {
    q: 'Wie genau ist das?',
    a: 'Die App misst in 2D aus dem Video und mittelt über viele Umdrehungen. Am genauesten wird es, wenn die Kamera genau seitlich und gerade steht (etwa auf Sattelhöhe) – die App prüft das live mit. Die Ergebnisse sind Richtwerte für Hobby-Radfahrer, keine medizinische Aussage.',
  },
  {
    q: 'Wo bleibt mein Video?',
    a: 'Auf deinem Gerät. Die komplette Auswertung läuft im Browser, nichts wird hochgeladen. Filmst du mit dem Handy für den PC, geht das Bild direkt vom Handy zum PC – nur für den Verbindungsaufbau tauschen die Geräte kurz verschlüsselte Verbindungsdaten über öffentliche Vermittlungsserver aus.',
  },
  {
    q: 'Handy oder Webcam?',
    a: 'Beides geht. Die Handykamera ist meist besser – und per QR-Code siehst du ihr Bild trotzdem groß am PC.',
  },
  {
    q: 'Geht das auch mit Triathlon- oder Zeitfahrrad?',
    a: 'Ja. Wähle unter „Dein Rad“ den Radtyp – dann bewertet die App Rücken- und Schulterwinkel in der Aero-Position und zeigt dir Hinweise zu den Armauflagen.',
  },
  {
    q: 'Was mache ich mit dem Ergebnis?',
    a: 'Du bekommst konkrete Schritte, z. B. „Sattel ca. 4–8 mm höher“, mit Anleitung zum Selbsteinstellen. Danach einfach neu messen. Wenn etwas wehtut, lass dich von einem professionellen Bike-Fitter beraten.',
  },
]

/** Hand-drawn underline below a highlighted word. */
function Swoosh() {
  return (
    <svg
      viewBox="0 0 200 14"
      preserveAspectRatio="none"
      className="absolute -bottom-1 left-0 h-3 w-full sm:-bottom-2 sm:h-4"
      aria-hidden="true"
    >
      <path d="M3 10C45 3 120 1 197 7" fill="none" stroke="var(--color-brand)" strokeWidth={6} strokeLinecap="round" />
    </svg>
  )
}

export function LandingPage() {
  const scrollToSteps = () => document.getElementById('so-gehts')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-20 md:grid-cols-[1.05fr_1fr] md:pt-16 md:pb-28">
          <div>
            <h1 className="font-display text-[2.75rem] leading-[1.02] font-bold tracking-tight text-balance sm:text-7xl">
              Sitzt du{' '}
              <span className="relative inline-block">
                richtig
                <Swoosh />
              </span>{' '}
              auf dem Rad?
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink-soft">
              Stell dein Rad auf die Rolle, film dich 20 Sekunden von der Seite – und erfahre, ob deine Sattelhöhe
              und Haltung passen. Kostenlos und ohne Anmeldung.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href={href('start')} className="btn btn-primary h-14 px-8 text-base">
                Jetzt analysieren
                <IconArrowRight className="h-5 w-5" strokeWidth={2} />
              </a>
              <button type="button" onClick={scrollToSteps} className="btn h-11 text-base underline-offset-4 hover:underline sm:h-14">
                Wie funktioniert das?
              </button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft sm:mt-10">
              {['Video bleibt auf deinem Gerät', 'Handy oder Webcam', 'Ergebnis in wenigen Minuten'].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <IconCheck className="h-4 w-4 text-deep" strokeWidth={2.5} />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div className="rounded-[2.5rem] bg-brand-soft px-4 pt-10 pb-6 sm:px-8">
              <CyclistIllustration className="h-auto w-full" />
            </div>
            {/* example result card */}
            <div className="absolute -bottom-6 left-4 rotate-[-2deg] rounded-2xl bg-white px-4 py-3 shadow-[0_12px_30px_-12px_rgba(30,27,24,0.35)] sm:left-8">
              <p className="text-xs text-ink-soft">Kniewinkel unten</p>
              <p className="font-display text-2xl font-bold">38°</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-deep">
                <IconCheck className="h-3.5 w-3.5" strokeWidth={3} />
                im Richtwert
              </p>
            </div>
            <div className="absolute -top-4 right-4 rotate-[3deg] rounded-full bg-deep px-4 py-2 text-sm font-semibold text-cream shadow-lg sm:right-8">
              Sattelhöhe passt ✓
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="so-gehts" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 md:py-24">
          <h2 className="max-w-xl font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            So einfach geht’s
          </h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ icon: StepIcon, title, text, color }, i) => (
              <li key={title} className={`flex flex-col rounded-[2rem] p-7 ${color}`}>
                <div className="flex items-start justify-between">
                  <span className="font-display text-6xl leading-none font-bold">{i + 1}</span>
                  <StepIcon className="h-8 w-8" />
                </div>
                <h3 className="mt-10 font-display text-2xl font-bold tracking-tight">{title}</h3>
                <p className="mt-2 text-ink/75">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* What is measured */}
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[0.9fr_1.1fr] md:py-24">
          <div>
            <h2 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
              Vier Winkel, die zählen
            </h2>
            <p className="mt-5 max-w-md text-lg text-ink-soft">
              Gemessen über mehrere Kurbelumdrehungen und mit gängigen Richtwerten verglichen – damit nicht ein
              einzelnes Bild das Ergebnis bestimmt.
            </p>
          </div>
          <ul className="rounded-[2rem] bg-white p-3 shadow-[0_1px_0_rgba(30,27,24,0.06)] sm:p-4">
            {MEASUREMENTS.map(({ title, text, value, dot }) => (
              <li key={title} className="flex items-center gap-4 rounded-2xl px-4 py-4 hover:bg-cream">
                <span className={`h-3 w-3 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm text-ink-soft">{text}</p>
                </div>
                <span className="shrink-0 rounded-full bg-cream px-3 py-1.5 text-sm font-semibold tabular-nums">
                  {value}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Privacy */}
        <section className="px-3 py-8 sm:px-5">
          <div className="mx-auto grid max-w-6xl gap-8 rounded-[2.5rem] bg-deep px-7 py-12 text-cream sm:px-12 sm:py-16 md:grid-cols-[1.2fr_1fr] md:items-end">
            <div>
              <IconLock className="h-9 w-9 text-sun-soft" />
              <h2 className="mt-6 font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
                Dein Video bleibt bei dir.
              </h2>
              <p className="mt-4 max-w-md text-cream/80">
                Die ganze Auswertung passiert in deinem Browser. Es gibt keinen Server, an den dein Video
                geschickt wird – nicht mal wir sehen es.
              </p>
            </div>
            <ul className="flex flex-col gap-3 md:justify-self-end">
              {['Kein Upload', 'Keine Anmeldung, kein Konto', 'Funktioniert am Handy und am PC'].map((item) => (
                <li key={item} className="flex items-center gap-3 text-lg">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sun-soft text-deep">
                    <IconCheck className="h-4 w-4" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[0.8fr_1.2fr] md:py-24">
          <div>
            <h2 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">Häufige Fragen</h2>
            <p className="mt-4 max-w-sm text-ink-soft">Kurz und ehrlich beantwortet – bevor du dein Rad auf die Rolle stellst.</p>
          </div>
          <div className="flex flex-col gap-3">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group rounded-[1.5rem] bg-white/80 p-5 open:bg-white">
                <summary className="cursor-pointer list-none font-display text-lg font-bold tracking-tight">
                  <span className="flex items-center justify-between gap-4">
                    {q}
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl transition group-open:rotate-45"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final call to action */}
        <section className="px-3 pb-10 sm:px-5">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 rounded-[2.5rem] bg-brand px-7 py-12 text-on-brand sm:px-12 sm:py-16 md:flex-row md:items-center md:justify-between">
            <h2 className="max-w-xl font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
              Rad auf die Rolle, los geht’s.
            </h2>
            <a href={href('start')} className="btn btn-dark h-14 shrink-0 px-8 text-base">
              Analyse starten
              <IconArrowRight className="h-5 w-5" strokeWidth={2} />
            </a>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-5 pt-4 pb-10 text-sm text-ink-soft">
        <span className="font-semibold text-ink">FitSpin</span> · Spin it. Fit it. · Richtwerte für Hobby-Radfahrer, keine
        medizinische Beratung.
      </footer>
    </>
  )
}
