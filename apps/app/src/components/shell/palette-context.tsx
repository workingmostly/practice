"use client"

import { createContext, use, useCallback, useEffect, useState } from "react"

type Palette = { open: boolean; setOpen: (open: boolean) => void; toggle: () => void }
const PaletteContext = createContext<Palette | null>(null)

export function PaletteProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  // Never over something else that's open: finish or close that first.
  const toggle = useCallback(() => setOpen((o) => !o && !document.querySelector("[data-slot=dialog-content][data-state=open], [data-slot=sheet-content][data-state=open]")), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggle])

  return <PaletteContext value={{ open, setOpen, toggle }}>{children}</PaletteContext>
}

export function usePalette() {
  const ctx = use(PaletteContext)
  if (!ctx) throw new Error("usePalette must be used inside PaletteProvider")
  return ctx
}
