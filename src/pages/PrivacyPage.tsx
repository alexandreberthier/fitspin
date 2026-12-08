import { IconArrowLeft } from '../components/icons'
import { SiteHeader } from '../components/SiteHeader'
import { href } from '../router'

/** One topic of the privacy notes. */
function Topic({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[2rem] bg-white/80 p-6 sm:p-8">
      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-ink-soft">{children}</div>
    </section>
  )
}

/**
 * Privacy notes: describes the actual data flows of the app (see CLAUDE.md – no server,
 * analysis in the browser). Keep in sync when adding services.
 */
export function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 pt-2 pb-16">
        <a href={href('home')} className="-mb-2 flex w-fit items-center gap-1 text-sm text-ink-soft hover:text-ink">
          <IconArrowLeft className="h-4 w-4" />
          Startseite
        </a>
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Datenschutz</h1>
          <p className="mt-3 text-lg text-ink-soft">
            Kurz gesagt: Dein Video und deine Messwerte bleiben auf deinem Gerät. Es gibt keine Anmeldung, keine
            Cookies, kein Tracking und keine Werbung.
          </p>
        </div>

        <Topic title="Dein Video">
          <p>
            Die Auswertung läuft komplett in deinem Browser. Das Erkennungsmodell wird dafür einmal von dieser Website
            geladen und rechnet dann auf deinem Gerät. Dein Video und die Kamerabilder werden nirgendwohin hochgeladen –
            auch nicht zu uns.
          </p>
        </Topic>

        <Topic title="Was im Browser gespeichert wird">
          <p>
            Damit du Messungen vergleichen kannst, speichert die App im lokalen Speicher deines Browsers: die Angaben zu
            deinem Rad, die Messwerte früherer Auswertungen (ohne Video) und deine Notizen dazu. Diese Daten verlassen
            dein Gerät nicht.
          </p>
          <p>
            Löschen kannst du sie im{' '}
            <a href={href('history')} className="font-semibold text-ink underline underline-offset-4">
              Verlauf
            </a>{' '}
            oder, indem du die Websitedaten in deinem Browser löschst.
          </p>
        </Topic>

        <Topic title="Hosting">
          <p>
            Die Website wird von Vercel Inc. (USA) ausgeliefert. Wie bei jedem Website-Aufruf verarbeitet der Anbieter
            dabei technisch notwendige Daten, etwa deine IP-Adresse, den Zeitpunkt und die abgerufene Datei, um die Seite
            ausliefern und vor Missbrauch schützen zu können. Mehr dazu in der{' '}
            <a
              href="https://vercel.com/legal/privacy-policy"
              className="font-semibold text-ink underline underline-offset-4"
              rel="noopener noreferrer"
              target="_blank"
            >
              Datenschutzerklärung von Vercel
            </a>
            .
          </p>
          <p>Schriften und Erkennungsmodell kommen von dieser Website selbst, nicht von Drittanbietern.</p>
        </Topic>

        <Topic title="Handy als Kamera">
          <p>
            Nur wenn du das Handy per QR-Code als Kamera für den PC nutzt: Das Kamerabild geht direkt vom Handy zum PC.
            Damit sich die beiden Geräte finden, tauschen sie kurz verschlüsselte Verbindungsdaten über öffentliche
            Vermittlungsserver (Nostr-Relays) aus – diese sehen nur verschlüsselte Daten, nicht dein Bild.
          </p>
          <p>
            Für den Verbindungsaufbau fragen die Geräte außerdem STUN-Server von Google und Cloudflare nach ihrer
            öffentlichen Adresse. Diese Server sehen dabei die IP-Adresse deines Geräts.
          </p>
        </Topic>
      </main>
    </>
  )
}
