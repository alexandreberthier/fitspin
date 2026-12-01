import { MODELS, type ModelVariant } from '../config'

interface Props {
  value: ModelVariant
  onChange: (value: ModelVariant) => void
  disabled?: boolean
}

export function ModelSelect({ value, onChange, disabled }: Props) {
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-medium text-slate-700">Erkennungsmodell</legend>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(MODELS) as ModelVariant[]).map((variant) => (
          <label
            key={variant}
            className={`flex cursor-pointer flex-col rounded-lg border p-3 text-sm ${
              value === variant ? 'border-cyan-600 bg-cyan-50' : 'border-slate-200 bg-white'
            }`}
          >
            <span className="flex items-center gap-2 font-medium">
              <input
                type="radio"
                name="model"
                value={variant}
                checked={value === variant}
                onChange={() => onChange(variant)}
              />
              {MODELS[variant].label}
            </span>
            <span className="mt-1 text-xs text-slate-500">{MODELS[variant].hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
