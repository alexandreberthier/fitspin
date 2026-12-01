/**
 * Estimates the remaining time of a long-running job from its progress.
 * The first frames are slow (model warm-up), so the speed is only measured from
 * a reference point after `warmUpProgress`, and an estimate is only given once
 * at least `minSeconds` have passed since then.
 */
export class RemainingTimeEstimator {
  private reference: { seconds: number; progress: number } | null = null
  private readonly warmUpProgress: number
  private readonly minSeconds: number

  constructor(warmUpProgress = 0.03, minSeconds = 2) {
    this.warmUpProgress = warmUpProgress
    this.minSeconds = minSeconds
  }

  /** @param progress 0…1, @param nowSeconds current time in seconds. Returns seconds left or null. */
  update(progress: number, nowSeconds: number): number | null {
    if (!this.reference) {
      if (progress >= this.warmUpProgress) this.reference = { seconds: nowSeconds, progress }
      return null
    }
    const elapsed = nowSeconds - this.reference.seconds
    const done = progress - this.reference.progress
    if (elapsed < this.minSeconds || done <= 0) return null
    return Math.max(0, ((1 - progress) * elapsed) / done)
  }
}
