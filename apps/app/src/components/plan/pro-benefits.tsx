import { Suspense } from "react"
import Link from "next/link"
import { ArrowRight, Check, EyeOff, Globe, MessageSquareText, Users, type LucideIcon } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"
import { getOwnDomain } from "@/lib/data/plan"
import { hasAiApp } from "@/lib/nav-meta"
import type { Plan } from "@/lib/plan"

type Benefit = { icon: LucideIcon; title: string; /** How they're using it, or what it would do for them. */ note: string; on: boolean; href: string; action: string }

/** On Settings → Subscription for a practice on Pro: what it gets, how it's using each part, and a way to start on the rest. */
export function ProBenefits({ plan }: { plan: Plan }) {
  return (
    <section className="grid gap-4">
      <h2 className="font-semibold">What you get with Pro</h2>
      <Suspense fallback={<Skeleton className="h-40 rounded-xl" />}><Benefits plan={plan} /></Suspense>
    </section>
  )
}

async function Benefits({ plan }: { plan: Plan }) {
  const { supabase, wsId } = await getScope()
  const [ai, domain, { data: ws }] = await Promise.all([
    hasAiApp(),
    getOwnDomain(),
    supabase.from("workspaces").select("profile_powered_by").eq("id", wsId).maybeSingle(),
  ])
  const labelHidden = ws?.profile_powered_by === false
  const benefits: Benefit[] = [
    clients(plan),
    {
      icon: MessageSquareText, title: "Ask Claude or ChatGPT about your practice", href: "/settings?tab=ai", on: ai, action: "Connect one",
      note: ai ? "Connected" : "Like “Who missed a check-in?”",
    },
    {
      icon: EyeOff, title: "Hide “Powered by Practice”", href: "/profile?tab=design", on: labelHidden, action: "Hide it",
      note: labelHidden ? "Hidden on your profile" : "It’s showing on your profile",
    },
    {
      icon: Globe, title: "Your own domain", href: "/profile?tab=design", on: Boolean(domain?.live), action: domain ? "Finish" : "Connect one",
      note: domain ? (domain.live ? domain.domain : `${domain.domain} isn’t finished`) : "For your profile, like jesscarter.com",
    },
  ]
  return (
    <ul className="grid gap-px overflow-hidden rounded-xl border border-hairline bg-hairline sm:grid-cols-2">
      {benefits.map(({ icon: Icon, title, note, on, href, action }) => (
        <li key={title} className="flex bg-background">
          <Link href={href} className="group flex min-w-0 flex-1 gap-3 p-4 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-medium">{title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
                {on ? <Check aria-hidden className="size-3.5 shrink-0 text-success" /> : null}
                <span className="truncate">{note}</span>
              </span>
              {on ? null : <span className="mt-2 flex items-center gap-1 font-medium">{action}<ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function clients({ active, free, reserved, unlimited }: Plan): Benefit {
  const base = { icon: Users, href: "/clients", action: "Add a client" }
  if (unlimited) return { ...base, title: "Unlimited clients", note: `${active} active now`, on: true }
  const more = active - free, ready = free + reserved - active
  return more > 0
    ? { ...base, title: "Room for more clients", note: `You’re coaching ${more} more than Free allows`, on: true }
    : { ...base, title: "Room for more clients", note: `${ready} seat${ready === 1 ? "" : "s"} ready to fill`, on: false }
}
