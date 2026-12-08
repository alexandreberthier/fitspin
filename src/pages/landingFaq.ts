import { REFERENCE } from '../config'
import type { FaqEntry } from '../lib/seo'

const range = (r: { min: number; max: number }) => `${r.min}–${r.max}°`

/** Also published as structured data (FAQPage) in the pre-rendered page – plain text only. */
export const FAQ: FaqEntry[] = [
  {
    q: 'Wie finde ich die richtige Sattelhöhe?',
    a: `Ein guter Anhaltspunkt ist der Kniewinkel ganz unten im Pedaltritt. Beim Treten gemessen gelten etwa ${range(REFERENCE.kneeFlexionAtBdc)} Beugung als Richtwert. Ist dein Bein stärker gestreckt, ist der Sattel eher zu hoch, ist es stärker gebeugt, eher zu tief. FitSpin misst diesen Winkel über viele Kurbelumdrehungen und schätzt, um wie viele Millimeter du den Sattel verstellen kannst.`,
  },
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
    a: 'Beides geht, das Handy ist meist besser: Es lässt sich leichter genau seitlich neben das Rad stellen. Am PC verbindest du es per QR-Code und siehst sein Bild trotzdem groß am Bildschirm.',
  },
  {
    q: 'Für welche Räder funktioniert das?',
    a: 'Für Rennrad, Gravel, Trekking- und City-Rad, Mountainbike sowie Triathlon- und Zeitfahrrad. Die Sattelhöhe wird bei allen Rädern bewertet, Hüfte, Rücken und Schulter je nach Radtyp – beim Triathlonrad zum Beispiel der Rückenwinkel in der Aero-Position.',
  },
  {
    q: 'Was mache ich mit dem Ergebnis?',
    a: 'Du bekommst konkrete Schritte, z. B. „Sattel ca. 4–8 mm höher“, mit Anleitung zum Selbsteinstellen. Danach einfach neu messen. Wenn etwas wehtut, lass dich von einem professionellen Bike-Fitter beraten.',
  },
  {
    q: 'Ersetzt das ein professionelles Bike-Fitting?',
    a: 'Nein. FitSpin ist ein einfacher Einstieg für Hobby-Radfahrer: Es zeigt dir anhand deines Videos, ob die wichtigsten Winkel im üblichen Bereich liegen, und hilft bei Sattelhöhe und Haltung. Ein Profi-Fitting misst genauer und berücksichtigt auch Beweglichkeit, Füße und Beschwerden – bei Schmerzen ist das der richtige Weg.',
  },
]
