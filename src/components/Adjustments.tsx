import type { ReactNode } from 'react'
import { ADJUST } from '../config'
import { formatRange, measurementScale, saddleHeightChange } from '../lib/adjust'
import { needsAdjustment, type CycleSummary, type Finding } from '../lib/analysis'
import { handlebarDirection } from '../lib/references'
import type { BikeProfile } from '../settings'
import { EditBikeButton } from './EditBikeButton'

interface Props {
  summary: CycleSummary
  findings: Finding[]
  profile: BikeProfile
  /** Opens the bike details (crank length / body height). */
  onEditBike?: () => void
}

function Guide({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl bg-cream/80 p-4">
      <summary className="cursor-pointer list-none font-semibold">
        <span className="flex items-center justify-between gap-3">
          {title}
          <span className="text-xl text-ink-soft transition group-open:rotate-45" aria-hidden="true">
            +
          </span>
        </span>
      </summary>
      <div className="mt-3 text-sm">{children}</div>
    </details>
  )
}

function SaddleGuide() {
  return (
    <Guide title="So stellst du die Sattelhöhe ein">
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>Aktuelle Höhe messen und notieren: Mitte Tretlager bis Oberkante Sattel, entlang des Sattelrohrs.</li>
        <li>Die Sattelstütze direkt über dem Rahmen mit Klebeband markieren – so findest du zurück.</li>
        <li>Die Sattelklemme lösen (meist ein Inbusschlüssel oder ein Schnellspanner).</li>
        <li>Stütze um den gewünschten Betrag verschieben und den Sattel gerade ausrichten (Spitze in Fahrtrichtung).</li>
        <li>
          Die Markierung für die Mindesteinstecktiefe („MIN“ oder „STOP“ auf der Stütze) darf danach nicht sichtbar
          sein.
        </li>
        <li>
          Klemme mit dem aufgedruckten Drehmoment festziehen. Bei Carbon-Teilen: Drehmomentschlüssel und
          Carbon-Montagepaste verwenden.
        </li>
        <li>Eine Runde fahren, dann neu messen. Größere Änderungen besser in mehreren kleinen Schritten.</li>
      </ol>
      <p className="mt-3 text-ink-soft">
        Gut zu wissen: Weil das Sattelrohr schräg steht, wandert der Sattel beim Hochstellen auch etwas nach hinten.
      </p>
    </Guide>
  )
}

function HandlebarGuide() {
  return (
    <Guide title="So änderst du die Lenkerhöhe">
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>
          Schau, ob Distanzringe („Spacer“) über oder unter dem Vorbau sitzen. Nur mit Spacern lässt sich die Höhe
          ohne neue Teile ändern.
        </li>
        <li>Klemmschrauben am Vorbau (seitlich am Gabelschaft) und die Deckelschraube oben lösen.</li>
        <li>
          Vorbau abnehmen und Spacer umsetzen: von oben nach unten = Lenker höher, von unten nach oben = Lenker
          tiefer.
        </li>
        <li>
          Vorbau wieder aufsetzen, mit der Deckelschraube das Lagerspiel einstellen (nur leicht anziehen – der Lenker
          muss sich frei drehen und darf nicht wackeln), Vorbau gerade ausrichten, Klemmschrauben mit dem
          aufgedruckten Drehmoment festziehen.
        </li>
        <li>Weitere Möglichkeiten: Vorbau umdrehen (anderer Winkel) oder ein anderer Vorbau.</li>
        <li>Danach Bremsen und Lenkung prüfen.</li>
      </ol>
      <p className="mt-3 text-ink-soft">
        Bei Carbon-Gabelschaft, innen verlegten Leitungen oder wenn du unsicher bist: lieber in die Fachwerkstatt.
      </p>
    </Guide>
  )
}

function PadGuide() {
  return (
    <Guide title="So passt du die Armauflagen an">
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>Höhe: Distanzstücke unter den Armauflagen (Pads) hinzufügen oder entfernen – höher = aufrechter Rücken.</li>
        <li>Vor/zurück: Pads in andere Montagelöcher setzen oder verschieben – weiter vorne = größerer Schulterwinkel.</li>
        <li>Schrauben mit dem aufgedruckten Drehmoment festziehen, danach Lenkung und Bremsen prüfen.</li>
        <li>Neue Position erst auf der Rolle testen und neu messen, dann draußen.</li>
      </ol>
      <p className="mt-3 text-ink-soft">
        Bei integrierten Aero-Cockpits oder Unsicherheit: Fachwerkstatt oder Bike-Fitter. Beachte auch die Regeln deines
        Wettkampfs zu Auflieger-Maßen.
      </p>
    </Guide>
  )
}

function CrankInfo({ crankLengthMm }: { crankLengthMm: number | null }) {
  return (
    <Guide title="Und die Kurbellänge?">
      <p>
        {crankLengthMm
          ? `Deine Kurbel ist ${crankLengthMm.toLocaleString('de-DE')} mm lang. `
          : 'Deine Kurbellänge ist noch nicht angegeben. '}
        Eine feste Regel, welche Länge zu wem passt, gibt es nicht – deshalb nennt die App hier keine Zahl.
      </p>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>
          Auf die maximale Leistung hat die Kurbellänge nur wenig Einfluss: In einer Studie (Martin &amp; Spirduso,
          2001) lag die beste Länge bei etwa 20 % der Beinlänge, die Unterschiede waren aber klein – übliche 170-mm-Kurbeln
          schränken die meisten Erwachsenen kaum ein.
        </li>
        <li>
          Längere Kurbeln beugen Hüfte und Knie oben im Pedaltritt stärker (u. a. Studien von Ferrer-Roca et al.).
          Ist dein Hüftwinkel oben sehr geschlossen, kann eine kürzere Kurbel helfen – das am besten mit einem
          Bike-Fitter besprechen.
        </li>
      </ul>
    </Guide>
  )
}

/** "What you can adjust": ordered, actionable hints with mm estimates and how-to guides. */
export function Adjustments({ summary, findings, profile, onEditBike }: Props) {
  const knee = findings.find((f) => f.id === 'knee')
  // Borderline values (bound within the spread) never lead to an adjustment, only to a second
  // measurement; optional ones (more upright, fine for comfort) only to a tip.
  const kneeOff = needsAdjustment(knee)
  const tt = profile.bikeType === 'tt'
  const adjustable = (f: Finding) => f.id === 'knee' || f.id === 'hip' || f.id === 'back' || f.id === 'shoulder'
  // Upper-body values that are rated for this bike type and clearly outside their range.
  const upperOff = findings.filter((f) => f.id !== 'knee' && adjustable(f) && needsAdjustment(f))
  const borderlineOff = findings.filter(
    (f) => adjustable(f) && f.borderline && (f.rating === 'low' || f.rating === 'high'),
  )
  const optional = findings.filter((f) => adjustable(f) && f.optional && !f.borderline)
  const scale = measurementScale(summary, profile)
  const saddle = saddleHeightChange(summary, scale?.mmPerPx ?? null)
  const stepLabel = kneeOff ? 'Schritt 2 – erst nach dem Sattel' : 'Schritt 1'
  const direction = handlebarDirection(findings)
  const conflict = direction === 'conflict'

  const saddleTarget =
    saddle && profile.saddleHeightMm
      ? (() => {
          const sign = saddle.direction === 'up' ? 1 : -1
          const a = profile.saddleHeightMm + sign * saddle.minMm
          const b = profile.saddleHeightMm + sign * saddle.maxMm
          return `also von ${profile.saddleHeightMm} auf etwa ${Math.min(a, b)}–${Math.max(a, b)} mm`
        })()
      : null

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Was du einstellen kannst</h2>

      {!kneeOff && upperOff.length === 0 && (
        <p className="rounded-[2rem] bg-leaf-soft p-6">
          {borderlineOff.length > 0
            ? 'Nach dieser Messung musst du nichts verstellen. Einzelne Werte liegen knapp außerhalb des Richtwerts – eine zweite Aufnahme zeigt, ob sich das bestätigt.'
            : optional.length > 0
              ? 'Nach dieser Messung musst du nichts verstellen. Du sitzt etwas aufrechter als der Richtwert – für Komfort ist das in Ordnung.'
              : 'Nach dieser Messung musst du nichts verstellen – die bewerteten Werte liegen im Richtwert.'}
        </p>
      )}

      {kneeOff && knee && (
        <div className="rounded-[2rem] bg-white/80 p-6">
          <p className="text-sm font-semibold text-ink-soft">Schritt 1</p>
          <h3 className="mt-1 font-display text-xl font-bold tracking-tight">
            Sattel {knee.rating === 'high' ? 'höher' : 'tiefer'} stellen
          </h3>
          {saddle ? (
            <p className="mt-2">
              Schätzung: <strong>{formatRange(saddle)}</strong> {saddle.direction === 'up' ? 'höher' : 'tiefer'}
              {saddleTarget ? `, ${saddleTarget}` : ''}. Der kleinere Wert bringt dich an den Rand des Richtwerts, der
              größere in die Mitte.
              {scale?.basis === 'height' &&
                ' Maßstab ist deine Körpergröße – mit der Kurbellänge wird die Schätzung genauer.'}
            </p>
          ) : (
            <p className="mt-2">
              {scale
                ? 'Eine Millimeter-Schätzung war mit dieser Aufnahme nicht möglich – verstelle in kleinen Schritten und miss neu.'
                : 'Mit deiner Kurbellänge (oder deiner Körpergröße) schätzt die App, um wie viele Millimeter.'}{' '}
              {!scale && <EditBikeButton onClick={onEditBike} />}
            </p>
          )}
          {saddle && saddle.maxMm > ADJUST.largeChangeMm && (
            <p className="mt-2 rounded-2xl bg-sun-soft/70 p-3 text-sm">
              Das ist eine große Änderung. Prüfe zuerst, ob die Kamera wirklich genau seitlich und gerade
              stand, und verstelle in mehreren Schritten mit neuer Messung dazwischen.
            </p>
          )}
          <p className="mt-2 text-sm text-ink-soft">
            Die Schätzung stammt aus einem 2D-Video und ist eine Näherung. Lieber etwas weniger verstellen und neu
            messen.
          </p>
          <div className="mt-4">
            <SaddleGuide />
          </div>
        </div>
      )}

      {upperOff.length > 0 && (
        <div className="rounded-[2rem] bg-white/80 p-6">
          <p className="text-sm font-semibold text-ink-soft">{stepLabel}</p>
          <h3 className="mt-1 font-display text-xl font-bold tracking-tight">
            {tt
              ? 'Armauflagen anpassen'
              : conflict
                ? 'Lenker / Vorbau prüfen'
                : direction
                  ? `Lenker ${direction === 'up' ? 'höher' : 'tiefer'} stellen`
                  : 'Lenker / Vorbau anpassen'}
          </h3>
          {kneeOff && (
            <p className="mt-2">
              Stell zuerst die Sattelhöhe ein und miss dann neu – sie verändert auch Hüft-, Rücken- und Schulterwinkel.
            </p>
          )}
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {upperOff.map((f) => (
              <li key={f.id}>{f.text}</li>
            ))}
          </ul>
          {conflict && (
            <p className="mt-2 rounded-2xl bg-sun-soft/70 p-3 text-sm">
              Hüft- und Rückenwinkel zeigen in verschiedene Richtungen. Das spricht eher dafür, dass die Sattelposition
              oder die Kameraposition nicht passt, als für eine bestimmte Lenkerhöhe. Prüfe zuerst Sattel und Kamera und
              miss neu – oder lass dir von einem Bike-Fitter helfen.
            </p>
          )}
          {!tt && !conflict && direction && (
            <p className="mt-2">
              Fang klein an: einen Spacer (5 oder 10 mm) umsetzen oder den Vorbau drehen, dann neu messen. Wie viele
              Millimeter es insgesamt sein müssen, lässt sich aus dem Video nicht verlässlich sagen – Becken, Rücken und
              Arme gleichen viel aus. Reicht das nicht, hilft ein anderer Vorbau oder ein Bike-Fitter.
            </p>
          )}
          <p className="mt-2 text-sm text-ink-soft">
            Richt- bzw. Orientierungswerte für deinen Radtyp. Ändere immer nur eine Sache und miss danach neu.
          </p>
          <div className="mt-4">{tt ? <PadGuide /> : <HandlebarGuide />}</div>
        </div>
      )}

      {optional.length > 0 && (
        <div className="rounded-[2rem] bg-white/80 p-6">
          <p className="text-sm font-semibold text-ink-soft">Optional</p>
          <h3 className="mt-1 font-display text-xl font-bold tracking-tight">Sportlicher sitzen?</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {optional.map((f) => (
              <li key={f.id}>{f.text}</li>
            ))}
          </ul>
          <p className="mt-2">
            Musst du nicht ändern. Wenn du es probieren willst: Lenker in kleinen Schritten tiefer (ein Spacer, 5–10 mm),
            ein paar Ausfahrten testen und neu messen – nur so weit, wie es bequem bleibt.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-[2rem] bg-white/60 p-4 sm:p-5">
        <h3 className="px-1 font-display text-lg font-bold tracking-tight">Anleitungen &amp; Hintergrund</h3>
        {!kneeOff && <SaddleGuide />}
        {(upperOff.length === 0 || tt) && <HandlebarGuide />}
        <CrankInfo crankLengthMm={profile.crankLengthMm} />
      </div>
    </section>
  )
}
