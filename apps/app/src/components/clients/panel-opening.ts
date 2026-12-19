"use client"

import { useSyncExternalStore } from "react"
import type { Offers } from "@/lib/offers"

/**
 * Lets the client panel appear the moment a row is clicked. The row already knows the client's name,
 * photo, status and goals, so the panel shows those straight away while the server sends the rest.
 *
 * `opening` is the client a click asked for; `shown` is the client whose full panel is on screen.
 */
export type Opening = { id: string; name: string; avatarUrl: string | null; status: string; goals: string[]; offers: Offers }
type State = { opening: Opening | null; shown: string | null }

let state: State = { opening: null, shown: null }
const listeners = new Set<() => void>()
const set = (patch: Partial<State>) => {
  const next = { ...state, ...patch }
  if (next.opening === state.opening && next.shown === state.shown) return
  state = next
  listeners.forEach((l) => l())
}

export const setOpening = (opening: Opening | null) => set({ opening })
export const setShown = (shown: string | null) => set({ shown })
export const getPanelState = () => state

const SERVER: State = { opening: null, shown: null }
export function usePanelState() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
    () => SERVER,
  )
}
