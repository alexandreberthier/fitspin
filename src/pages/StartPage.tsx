import { useState } from 'react'
import { FlowLayout } from '../components/FlowLayout'
import { IconArrowRight, IconRecord, IconUpload } from '../components/icons'
import { PhoneHandoff } from '../components/PhoneHandoff'
import { detectionSupportProblem } from '../pose/errors'
import { href } from '../router'
import { isMobileDevice, type BikeProfile } from '../settings'
import { BikePanel } from '../components/BikePanel'

interface Props {
  profile: BikeProfile
  onProfileChange: (profile: BikeProfile) => void
}

/** Step 1: choose between live camera and video upload. */
export function StartPage({ profile, onProfileChange }: Props) {
  // Told before filming, not after: some browsers cannot run the detection at all.
  const [problem] = useState(detectionSupportProblem)
  const [desktop] = useState(() => !isMobileDevice())
  // Collapsed: the bike can also be entered while the video is being analysed.
  const [bikeOpen, setBikeOpen] = useState(false)
  return (
    <FlowLayout step={0} back={{ route: 'home', label: 'Startseite' }}>
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Wie möchtest du aufnehmen?</h1>
        <p className="mt-3 text-lg text-ink-soft">Beide Wege führen zum selben Ergebnis.</p>
      </div>

      {problem && (
        <p role="alert" className="rounded-2xl bg-brand-soft p-4 text-sm">
          <strong>In diesem Browser klappt die Auswertung leider nicht.</strong> {problem}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <a
          href={href('live')}
          className="group relative flex flex-col rounded-[2rem] bg-brand-soft p-7 transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-20px_rgba(30,27,24,0.5)]"
        >
          <span className="absolute top-6 right-6 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-cream">
            Empfohlen
          </span>
          <IconRecord className="h-10 w-10" />
          <h2 className="mt-8 font-display text-2xl font-bold tracking-tight">Live mit Kamera</h2>
          <p className="mt-2 text-ink/75">
            {desktop
              ? 'Am besten filmt dein Handy von der Seite (Verbindung per QR-Code), sonst die Webcam. Die App prüft live, ob du gut im Bild bist, und nimmt dann 20 Sekunden auf.'
              : 'Kamera an, die App prüft live, ob du gut im Bild bist, und nimmt dann 20 Sekunden auf.'}
          </p>
          <span className="mt-6 flex items-center gap-2 font-semibold">
            {desktop ? 'Kamera wählen' : 'Kamera starten'}
            <IconArrowRight className="h-5 w-5 transition group-hover:translate-x-1" strokeWidth={2} />
          </span>
        </a>

        <a
          href={href('video')}
          className="group flex flex-col rounded-[2rem] bg-sun-soft p-7 transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-20px_rgba(30,27,24,0.5)]"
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

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <BikePanel
          title="Dein Rad (optional)"
          profile={profile}
          onChange={onProfileChange}
          open={bikeOpen}
          onOpenChange={setBikeOpen}
          hint="Damit die Hinweise zu deinem Rad passen und die App Millimeter schätzen kann. Du kannst es auch während der Auswertung oder im Ergebnis angeben."
        />

        {desktop && <PhoneHandoff />}
      </div>
    </FlowLayout>
  )
}
