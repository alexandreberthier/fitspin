// Live preview of the key values per crank revolution while the camera runs.
// Works on the raw live detections (no look-ahead), so it is less precise than
// the analysis afterwards – it is shown as a live preview only.
import { median } from './cycle'

export interface LiveSample {
  time: number
  /** Ankle height in pixels (y pointing down). */
  ankleY: number
  knee: number | null
  hip: number | null
  back: number | null
}

export interface LiveValues {
  /** Median of the last revolutions (null until available). */
  kneeAtBdc: number | null
  hipAtTdc: number | null
  back: number | null
  /** Number of bottom dead centres seen so far. */
  revolutions: number
  /** Cadence from the last revolutions (rpm), null until two BDCs were seen. */
  cadenceRpm: number | null
  /** Time (s) of the last bottom dead centre, null if none yet. */
  lastBdcTime: number | null
}

/** How many recent revolutions the live values are averaged over. */
const RECENT = 3
/** Samples kept for the back angle (s). */
const BUFFER_SECONDS = 2

/**
 * Detects dead centres on the fly with hysteresis ("zig-zag"): while the ankle
 * moves down, the lowest point so far is the BDC candidate; it is confirmed as
 * soon as the ankle has risen again by `hysteresisPx`. Same for the TDC.
 */
export class LiveRevolutionTracker {
  private samples: LiveSample[] = []
  private seeking: 'bdc' | 'tdc' | null = null
  private candidate: LiveSample | null = null
  private kneeValues: number[] = []
  private hipValues: number[] = []
  private bdcCount = 0
  private bdcTimes: number[] = []

  reset(): void {
    this.samples = []
    this.seeking = null
    this.candidate = null
    this.kneeValues = []
    this.hipValues = []
    this.bdcCount = 0
    this.bdcTimes = []
  }

  /** `hysteresisPx`: minimum ankle travel that confirms a dead centre (e.g. 0.3 × shank length). */
  push(sample: LiveSample, hysteresisPx: number): void {
    this.samples.push(sample)
    while (this.samples.length && this.samples[0].time < sample.time - BUFFER_SECONDS) this.samples.shift()
    // Light smoothing of the ankle height against jitter of the live detection.
    const last = this.samples.slice(-3)
    const y = last.reduce((sum, s) => sum + s.ankleY, 0) / last.length
    // The smoothed height belongs to the middle frame of the window (avoids a one-frame lag).
    const current = { ...last[Math.floor((last.length - 1) / 2)], ankleY: y }

    if (!this.candidate) {
      this.candidate = current
      return
    }
    if (this.seeking === null) {
      // Decide the first direction once the ankle has moved enough.
      if (Math.abs(y - this.candidate.ankleY) >= hysteresisPx) {
        this.seeking = y > this.candidate.ankleY ? 'bdc' : 'tdc'
        this.candidate = current
      }
      return
    }
    if (this.seeking === 'bdc') {
      if (y >= this.candidate.ankleY) this.candidate = current
      else if (this.candidate.ankleY - y >= hysteresisPx) {
        this.confirm('bdc', this.candidate)
        this.seeking = 'tdc'
        this.candidate = current
      }
    } else {
      if (y <= this.candidate.ankleY) this.candidate = current
      else if (y - this.candidate.ankleY >= hysteresisPx) {
        this.confirm('tdc', this.candidate)
        this.seeking = 'bdc'
        this.candidate = current
      }
    }
  }

  private confirm(kind: 'bdc' | 'tdc', at: LiveSample): void {
    if (kind === 'bdc') {
      this.bdcCount++
      this.bdcTimes = [...this.bdcTimes, at.time].slice(-(RECENT + 1))
      if (at.knee !== null) this.kneeValues = [...this.kneeValues, at.knee].slice(-RECENT)
    } else {
      if (at.hip !== null) this.hipValues = [...this.hipValues, at.hip].slice(-RECENT)
    }
  }

  /** Cadence from the median duration of the last revolutions. */
  private cadence(): number | null {
    const durations = this.bdcTimes.slice(1).map((t, i) => t - this.bdcTimes[i])
    if (!durations.length) return null
    const d = median(durations)
    return d > 0 ? 60 / d : null
  }

  values(): LiveValues {
    const backs = this.samples.map((s) => s.back).filter((v): v is number => v !== null)
    return {
      kneeAtBdc: this.kneeValues.length ? median(this.kneeValues) : null,
      hipAtTdc: this.hipValues.length ? median(this.hipValues) : null,
      back: backs.length ? median(backs) : null,
      revolutions: this.bdcCount,
      cadenceRpm: this.cadence(),
      lastBdcTime: this.bdcTimes.length ? this.bdcTimes[this.bdcTimes.length - 1] : null,
    }
  }
}
