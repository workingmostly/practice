import Link from "next/link"
import type { PageTab } from "@/lib/page-tabs"
import { cn } from "@/lib/utils"

/** Under a page's title: its tabs, each with its own address. */
export function PageTabs({ tabs, active }: { tabs: PageTab[]; active: string }) {
  return (
    <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
      {tabs.map((t) => (
        <Link
          key={t.v} href={t.href} aria-current={active === t.v ? "page" : undefined}
          className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", active === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
        >
          {t.l}
        </Link>
      ))}
    </nav>
  )
}
