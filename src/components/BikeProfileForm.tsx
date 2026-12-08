import { useState } from 'react'
import { BIKE_TYPES, CRANK_LENGTHS, type BikeProfile, type BikeType } from '../settings'

interface Props {
  value: BikeProfile
  onChange: (profile: BikeProfile) => void
  /** Only bike type and crank length up front; saddle height and body height folded away. */
  compact?: boolean
}

const formatMm = (mm: number) => mm.toLocaleString('de-DE')

/** Bike type, crank length and (optional) current saddle height and body height. */
export function BikeProfileForm({ value, onChange, compact = false }: Props) {
  // Fixed after the first render, so the section does not fold away while someone edits it.
  const [optionalOpen] = useState(() => value.saddleHeightMm !== null || value.bodyHeightCm !== null)
  const optionalFields = (
    <>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Aktuelle Sattelhöhe in mm (optional)</span>
        <input
          type="number"
          inputMode="numeric"
          min={400}
          max={1100}
          placeholder="z. B. 742"
          value={value.saddleHeightMm ?? ''}
          onChange={(e) => {
            const mm = Number(e.target.value)
            onChange({ ...value, saddleHeightMm: e.target.value && Number.isFinite(mm) && mm > 0 ? mm : null })
          }}
          className="h-11 rounded-full border border-ink/15 bg-white px-4"
        />
        <span className="text-xs text-ink-soft">
          Mitte Tretlager bis Oberkante Sattel, entlang des Sattelrohrs gemessen. Dann sagt dir die App, auf welche
          Höhe du ungefähr stellen kannst.
        </span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Körpergröße in cm (optional)</span>
        <input
          type="number"
          inputMode="numeric"
          min={120}
          max={220}
          placeholder="z. B. 178"
          value={value.bodyHeightCm ?? ''}
          onChange={(e) => {
            const cm = Number(e.target.value)
            onChange({ ...value, bodyHeightCm: e.target.value && Number.isFinite(cm) && cm > 0 ? cm : null })
          }}
          className="h-11 rounded-full border border-ink/15 bg-white px-4"
        />
        <span className="text-xs text-ink-soft">
          Nur nötig, wenn du deine Kurbellänge nicht kennst – dann schätzt die App die Millimeter über deine
          Körperproportionen (etwas ungenauer). Mit beiden Angaben macht sie eine Gegenprobe.
        </span>
      </label>
    </>
  )

  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="text-sm font-semibold">Welches Rad fährst du?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(BIKE_TYPES) as BikeType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onChange({ ...value, bikeType: type })}
              aria-pressed={value.bikeType === type}
              className={`h-10 rounded-full border-2 px-4 text-sm font-semibold transition ${
                value.bikeType === type ? 'border-ink bg-ink text-cream' : 'border-ink/15 bg-white hover:border-ink/40'
              }`}
            >
              {BIKE_TYPES[type]}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Kurbellänge</span>
        <select
          value={value.crankLengthMm ?? ''}
          onChange={(e) => onChange({ ...value, crankLengthMm: e.target.value ? Number(e.target.value) : null })}
          className="h-11 rounded-full border border-ink/15 bg-white px-4"
        >
          <option value="">Weiß ich nicht</option>
          {CRANK_LENGTHS.map((mm) => (
            <option key={mm} value={mm}>
              {formatMm(mm)} mm
            </option>
          ))}
        </select>
        <span className="text-xs text-ink-soft">
          Steht auf der Innenseite der Kurbel, z. B. „172.5“. Damit kann die App Millimeter für die Sattelhöhe schätzen.
          {compact && ' Weißt du sie nicht, geht es auch über deine Körpergröße (weitere Angaben).'}
        </span>
      </label>

      {compact ? (
        <details className="group" open={optionalOpen}>
          <summary className="cursor-pointer list-none text-sm font-semibold">
            <span className="flex items-center justify-between gap-3">
              Weitere Angaben (optional): Sattelhöhe, Körpergröße
              <span className="text-xl text-ink-soft transition group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </span>
          </summary>
          <div className="mt-4 flex flex-col gap-5">{optionalFields}</div>
        </details>
      ) : (
        optionalFields
      )}
    </div>
  )
}
