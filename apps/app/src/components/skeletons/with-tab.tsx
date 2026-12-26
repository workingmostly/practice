"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"

/**
 * A skeleton for a page with tabs shows the tab that's opening. Which one is only known in the browser, so the first tab stands in
 * until then.
 */
export function WithTab({ param = "tab", options }: { param?: string; /** Each tab's skeleton. The first is the page itself. */ options: Record<string, React.ReactNode> }) {
  const first = Object.values(options)[0]
  return <Suspense fallback={first}><Chosen param={param} options={options} /></Suspense>
}

function Chosen({ param, options }: { param: string; options: Record<string, React.ReactNode> }) {
  return options[useSearchParams().get(param) ?? ""] ?? Object.values(options)[0]
}
