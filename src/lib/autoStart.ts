// Auto start of the live recording: is the rider ready (in the picture, side-on,
// camera level, pedalling steadily)? Pure functions – the live page feeds them.
import { LIVE, PLAUSIBILITY } from '../config'
import type { StableChecks } from './alignment'

export interface ReadinessInput {
  checks: StableChecks
  /** null = no level sensor available (not checked). */
  levelOk: boolean | null
  /** Revolutions counted since the auto start was armed. */
  revolutionsSinceArm: number
  cadenceRpm: number | null
  /** Seconds since the last bottom dead centre, null if none yet. */
  secondsSinceLastBdc: number | null
}

export type NotReadyReason = 'person' | 'body' | 'side' | 'level' | 'pedal'

export type Readiness = { ready: true } | { ready: false; reason: NotReadyReason; pedalProgress: number }

/** First missing condition in a fixed order, or ready. */
export function evaluateReadiness(input: ReadinessInput): Readiness {
  const pedalProgress = Math.min(1, input.revolutionsSinceArm / LIVE.autoStartRevolutions)
  const notReady = (reason: NotReadyReason): Readiness => ({ ready: false, reason, pedalProgress })
  if (!input.checks.personFound) return notReady('person')
  if (!input.checks.fullBodyVisible) return notReady('body')
  if (!input.checks.sideView) return notReady('side')
  if (input.levelOk === false) return notReady('level')
  const pedalling =
    input.revolutionsSinceArm >= LIVE.autoStartRevolutions &&
    input.cadenceRpm !== null &&
    input.cadenceRpm >= PLAUSIBILITY.minCadenceRpm &&
    input.cadenceRpm <= PLAUSIBILITY.maxCadenceRpm &&
    input.secondsSinceLastBdc !== null &&
    input.secondsSinceLastBdc <= LIVE.pedallingTimeoutSeconds
  return pedalling ? { ready: true } : notReady('pedal')
}

/**
 * Keeps track of how long the rider has been ready without interruption.
 * Returns true once readiness held for LIVE.autoStartHoldSeconds.
 */
export class ReadyHold {
  private since: number | null = null

  reset(): void {
    this.since = null
  }

  update(ready: boolean, now: number): boolean {
    if (!ready) {
      this.since = null
      return false
    }
    this.since ??= now
    return now - this.since >= LIVE.autoStartHoldSeconds
  }

  /** 0..1 progress of the hold time (for a progress display). */
  progress(now: number): number {
    return this.since === null ? 0 : Math.min(1, (now - this.since) / LIVE.autoStartHoldSeconds)
  }
}
