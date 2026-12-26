import { useEffect } from "react"

/** A length of time as a clock shows it: 4:05, or 1:04:05. */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, "0")
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`
}

/** Keeps the screen on while training. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    const take = () => navigator.wakeLock.request("screen").then((l) => { lock = l }).catch(() => {})
    take()
    const again = () => { if (document.visibilityState === "visible") take() }
    document.addEventListener("visibilitychange", again)
    return () => { document.removeEventListener("visibilitychange", again); lock?.release().catch(() => {}) }
  }, [on])
}

/** A short, soft beep for the end of a rest or a step. */
export function beep() {
  try {
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.4)
    o.onended = () => ctx.close()
  } catch {
    // No sound where audio isn't allowed; the buzz and the screen still say it.
  }
}
