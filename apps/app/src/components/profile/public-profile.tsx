import { ExternalLink, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatMoney, initials } from "@/lib/format"
import { INTERVAL_LABEL, type PublicProfile } from "@/lib/profile"
import { EnquiryForm } from "./enquiry-form"

/**
 * A coach's public page, styled like the profile card on the marketing site:
 * a gridded cover, the photo overlapping it on the left, tags, services as a list and one clear button.
 * Also rendered as the live preview in the Profile editor.
 */
export function PublicProfileView({ p, preview = false }: { p: PublicProfile; preview?: boolean }) {
  const primary = p.booking_url
    ? { href: p.booking_url, label: "Book a call", external: true }
    : p.form ? { href: "#enquire", label: "Work with me", external: false } : null
  return (
    <div
      className="min-h-full bg-sidebar px-4 py-8 sm:py-14"
      style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)", backgroundSize: "16px 16px" }}
    >
      <div className="mx-auto grid max-w-[560px] gap-4">
        <article className="overflow-hidden rounded-2xl border border-border bg-background text-sm shadow-[0_1px_3px_rgba(17,17,17,.05),0_30px_70px_-28px_rgba(17,17,17,.28)]">
          <div
            className="h-28 bg-muted sm:h-32"
            style={{ backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)", backgroundSize: "20px 20px" }}
          />
          <div className="flex flex-col items-start px-5 pb-6 sm:px-7 sm:pb-7">
            {p.logo_url ? (
              <img src={p.logo_url} alt="" className="-mt-11 size-[88px] rounded-full border-4 border-background object-cover" />
            ) : (
              <div className="-mt-11 grid size-[88px] place-items-center rounded-full border-4 border-background bg-[#F6D7C8] text-2xl font-semibold text-[#111]/70">{initials(p.name)}</div>
            )}
            <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em]">{p.name}</h1>
            {p.headline || p.location ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-1 text-muted-foreground">
                {p.location ? <MapPin className="size-3.5 shrink-0" /> : null}
                {[p.headline, p.location].filter(Boolean).join(" · ")}
              </p>
            ) : null}
            {p.specialisms.length ? (
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {p.specialisms.map((s) => <li key={s} className="rounded-md border border-border px-2 py-px text-xs font-medium">{s}</li>)}
              </ul>
            ) : null}

            {p.bio ? <p className="mt-5 text-[15px] leading-relaxed whitespace-pre-line text-foreground/85">{p.bio}</p> : null}

            {p.services.length ? (
              <ul className="mt-5 w-full border-t border-hairline">
                {p.services.map((s) => (
                  <li key={s.name} className="flex items-center justify-between gap-4 border-b border-hairline py-3">
                    <span className="grid min-w-0 leading-snug">
                      <b className="font-semibold">{s.name}</b>
                      {s.description ? <small className="text-[13px] text-muted-foreground">{s.description}</small> : null}
                    </span>
                    <b className="shrink-0 font-semibold tabular-nums">{formatMoney(s.price_pence, p.currency)}{INTERVAL_LABEL[s.billing_interval]}</b>
                  </li>
                ))}
              </ul>
            ) : null}

            {primary ? (
              <div className="mt-5 grid w-full gap-2">
                <Button size="lg" className="h-11 w-full rounded-[10px] text-[15px]" asChild>
                  <a href={primary.href} {...(primary.external ? { target: "_blank", rel: "noreferrer" } : {})}>{primary.label}</a>
                </Button>
                {p.booking_url && p.form ? (
                  <Button size="lg" variant="outline" className="h-11 w-full rounded-[10px] text-[15px]" asChild><a href="#enquire">Work with me</a></Button>
                ) : null}
              </div>
            ) : null}

            {p.links.length ? (
              <ul className="mt-5 flex w-full flex-wrap gap-1.5">
                {p.links.map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-[13px] font-medium hover:bg-muted">
                      {l.label} <ExternalLink className="size-3 text-muted-foreground" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </article>

        {p.form ? (
          <section id="enquire" className="scroll-mt-6 rounded-2xl border border-border bg-background p-5 shadow-[0_1px_3px_rgba(17,17,17,.05)] sm:p-7">
            <h2 className="text-lg font-semibold tracking-[-0.01em]">{p.form.title}</h2>
            {p.form.intro ? <p className="mt-1 text-sm text-muted-foreground">{p.form.intro}</p> : null}
            <div className="mt-5"><EnquiryForm handle={p.handle} form={p.form} preview={preview} /></div>
          </section>
        ) : null}

        <footer className="py-2 text-center text-xs text-muted-foreground">
          Powered by <a href="https://www.ourpractice.co" className="font-medium text-foreground underline-offset-2 hover:underline">Practice</a>
        </footer>
      </div>
    </div>
  )
}
