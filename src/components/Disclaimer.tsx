import { IconInfo } from './icons'

/** Short notice required by the project rules (CLAUDE.md). */
export function Disclaimer() {
  return (
    <p className="flex gap-3 rounded-2xl bg-sun-soft/70 p-4 text-sm">
      <IconInfo className="mt-0.5 h-5 w-5 shrink-0" />
      <span>
        <strong>Gut zu wissen:</strong> Das ist eine 2D-Messung aus einem Video. Wie genau sie ist, hängt von der
        Kameraposition ab (genau seitlich, auf Tretlagerhöhe). Alle Werte und Hinweise sind Richtwerte, keine
        medizinische Aussage. Bei Schmerzen oder Beschwerden wende dich an einen professionellen Bike-Fitter.
      </span>
    </p>
  )
}
