// User settings stored in the browser (localStorage).
import { useEffect, useState } from 'react'
import type { ModelVariant } from './config'

const MODEL_STORAGE_KEY = 'bike-fitting:model'

/** Rough check for phones/tablets – used only for sensible defaults. */
export function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)
}

/** Heavy model on desktops, the faster full model on phones (CLAUDE.md: offer as setting). */
function initialModel(): ModelVariant {
  try {
    const stored = localStorage.getItem(MODEL_STORAGE_KEY)
    if (stored === 'heavy' || stored === 'full') return stored
  } catch {
    // storage blocked (private mode)
  }
  return isMobileDevice() ? 'full' : 'heavy'
}

export function useModelSetting(): [ModelVariant, (model: ModelVariant) => void] {
  const [model, setModel] = useState<ModelVariant>(initialModel)
  useEffect(() => {
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, model)
    } catch {
      // the choice is then just not remembered
    }
  }, [model])
  return [model, setModel]
}
