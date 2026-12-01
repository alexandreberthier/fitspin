// User settings stored in the browser (localStorage).
import { useCallback, useEffect, useState } from 'react'
import type { ModelVariant } from './config'
import { parseHistory, upsertMeasurement, type SavedMeasurement } from './lib/history'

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

export type BikeType = 'road' | 'tt' | 'gravel' | 'trekking' | 'mtb'

export const BIKE_TYPES: Record<BikeType, string> = {
  road: 'Rennrad',
  tt: 'Triathlon / Zeitfahren',
  gravel: 'Gravel',
  trekking: 'Trekking / City',
  mtb: 'Mountainbike',
}

/** Common crank lengths in mm (printed on the inside of the crank arm). */
export const CRANK_LENGTHS = [165, 170, 172.5, 175, 177.5]

export interface BikeProfile {
  bikeType: BikeType | null
  /** null = unknown */
  crankLengthMm: number | null
  /** Current saddle height (centre of bottom bracket to top of saddle), optional. */
  saddleHeightMm: number | null
  /** Body height in cm, optional: fallback scale if the crank length is unknown, and a cross-check. */
  bodyHeightCm: number | null
}

const PROFILE_STORAGE_KEY = 'bike-fitting:bike'
const EMPTY_PROFILE: BikeProfile = { bikeType: null, crankLengthMm: null, saddleHeightMm: null, bodyHeightCm: null }

function loadProfile(): BikeProfile {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) ?? 'null') as Partial<BikeProfile> | null
    return {
      bikeType: parsed?.bikeType && parsed.bikeType in BIKE_TYPES ? parsed.bikeType : null,
      crankLengthMm: typeof parsed?.crankLengthMm === 'number' ? parsed.crankLengthMm : null,
      saddleHeightMm: typeof parsed?.saddleHeightMm === 'number' ? parsed.saddleHeightMm : null,
      bodyHeightCm: typeof parsed?.bodyHeightCm === 'number' ? parsed.bodyHeightCm : null,
    }
  } catch {
    return EMPTY_PROFILE
  }
}

/** Bike details, remembered in the browser for the next analysis. */
export function useBikeProfile(): [BikeProfile, (profile: BikeProfile) => void] {
  const [profile, setProfile] = useState<BikeProfile>(loadProfile)
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile))
    } catch {
      // not remembered then
    }
  }, [profile])
  return [profile, setProfile]
}

const HISTORY_STORAGE_KEY = 'fitspin:history'

/** Saved measurements (values only, no video), kept in this browser. */
export function useMeasurementHistory() {
  const [history, setHistory] = useState<SavedMeasurement[]>(() => {
    try {
      return parseHistory(localStorage.getItem(HISTORY_STORAGE_KEY))
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
    } catch {
      // storage blocked or full – history is then only kept for this visit
    }
  }, [history])
  const save = useCallback((entry: SavedMeasurement) => setHistory((h) => upsertMeasurement(h, entry)), [])
  const remove = useCallback((id: string) => setHistory((h) => h.filter((m) => m.id !== id)), [])
  const clear = useCallback(() => setHistory([]), [])
  return { history, save, remove, clear }
}

/** Number of saved measurements, read once (for the header link). */
export function savedMeasurementCount(): number {
  try {
    return parseHistory(localStorage.getItem(HISTORY_STORAGE_KEY)).length
  } catch {
    return 0
  }
}
