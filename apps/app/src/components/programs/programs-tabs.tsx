"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/programs", label: "Training" },
  { href: "/programs/nutrition", label: "Nutrition" },
  { href: "/programs/integrations", label: "Integrations" },
]

export function ProgramsTabs() {
  const pathname = usePathname()
  const active = TABS.slice().reverse().find((t) => pathname === t.href || pathname.startsWith(t.href + "/"))?.href
  return (
    <nav className="flex gap-5 px-4 sm:px-6" aria-label="Programs">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active === t.href ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 py-2.5 text-sm font-medium transition-colors",
            active === t.href ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
