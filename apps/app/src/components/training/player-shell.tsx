"use client"

import { useSyncExternalStore } from "react"
import { clientAccent } from "@/lib/client-accent"
import type { SavedSession } from "@/components/conditioning/session-player"
import type { SavedWorkout } from "./workout-player"
import type { WorkoutLog } from "@/lib/workout-types"

export type SaveLog = (log: WorkoutLog, clientId: string | null) => Promise<{ error?: string }>

/** What was in progress on this device: a workout, or a run. Left more than 12 hours ago, it's over. */
export function loadPlaying(key: string): SavedWorkout | SavedSession | null {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? "null") as SavedWorkout | SavedSession | null
    const at = s && ("going" in s ? s.going?.startedAt : s.startedAt)
    return s && at && Date.now() - at < 12 * 3600 * 1000 ? s : null
  } catch {
    return null
  }
}

const isClient = () => true
const subscribeNoop = () => () => {}

/**
 * Around the player: the whole screen on a phone, a phone-shaped card on anything bigger, in the practice's colour.
 * What's inside mounts only in the browser: a workout in progress lives in localStorage, and reading it while the page
 * first renders would make the server's HTML and the browser's disagree.
 */
export function PlayerShell({ accent, children }: { accent?: string; children: () => React.ReactNode }) {
  const ready = useSyncExternalStore(subscribeNoop, isClient, () => false)
  return (
    <div className="client-accent flex min-h-dvh flex-col bg-sidebar md:items-center md:py-6" style={clientAccent(accent)}>
      <div className="flex w-full flex-1 flex-col bg-background md:h-[min(860px,calc(100dvh-3rem))] md:max-w-md md:flex-none md:overflow-hidden md:rounded-[28px] md:shadow-pane">
        {ready ? children() : <div className="flex-1" />}
      </div>
    </div>
  )
}

/** Who a coach's own run-through is saved to, when they didn't start it from a client. */
export function SaveTo({ clients, value, onChange }: { clients: { id: string; name: string }[]; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-muted-foreground">Save to</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="h-11 rounded-xl border border-input bg-background px-3">
        <option value="">Choose a client</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  )
}
