// Short beeps for the recording countdown (Web Audio, no sound files).
// The AudioContext must be created in a click handler, otherwise browsers
// (especially iOS Safari) keep it muted.

export function createAudio(): AudioContext | null {
  try {
    return new AudioContext()
  } catch {
    return null
  }
}

export function beep(ctx: AudioContext | null, frequency = 880, duration = 0.12): void {
  if (!ctx) return
  const t = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.35, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + duration + 0.02)
}
