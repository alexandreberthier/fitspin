import { MODELS, type ModelVariant } from '../config'

interface Props {
  value: ModelVariant
  onChange: (value: ModelVariant) => void
  disabled?: boolean
}

export function ModelSelect({ value, onChange, disabled }: Props) {
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-semibold">Erkennungsmodell</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(MODELS) as ModelVariant[]).map((variant) => (
          <label
            key={variant}
            className={`flex cursor-pointer gap-3 rounded-2xl border-2 p-4 text-sm transition ${
              value === variant ? 'border-ink bg-white' : 'border-transparent bg-white/60 hover:bg-white'
            }`}
          >
            <input
              type="radio"
              name="model"
              value={variant}
              checked={value === variant}
              onChange={() => onChange(variant)}
              className="mt-0.5 accent-ink"
            />
            <span>
              <span className="block font-semibold">{MODELS[variant].label}</span>
              <span className="mt-0.5 block text-ink-soft">{MODELS[variant].hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
