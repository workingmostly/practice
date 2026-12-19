import { ArrowUpRight, Award, BadgeCheck, CalendarDays, Link2, MapPin, MessageSquareText } from "lucide-react"
import { formatMoney, initials } from "@/lib/format"
import { INTERVAL_LABEL, type PublicProfile, type PublicQualification } from "@/lib/profile"
import { DEFAULT_THEME, themeStyle } from "@/lib/profile-theme"
import { registerFor, verifiedLabel } from "@/lib/qualifications"
import { cn } from "@/lib/utils"
import { EnquiryForm } from "./enquiry-form"
import { profileFontVars } from "./profile-fonts"

/**
 * A coach's public page, styled like the profile card on the marketing site: a gridded cover,
 * the photo overlapping it, tags and services as a list, then a stack of buttons and their
 * qualifications. Takes on the coach's branding. Also rendered as the live preview in the editor.
 */
export function PublicProfileView({ p, preview = false }: { p: PublicProfile; preview?: boolean }) {
  const t = p.theme
  const outline = t.button_fill === "outline"
  const buttons = [
    ...(p.booking_url ? [{ href: p.booking_url, label: "Book a call", icon: CalendarDays, external: true }] : []),
    ...(p.form ? [{ href: "#enquire", label: p.form.title || "Work with me", icon: MessageSquareText, external: false }] : []),
  ]
  const bg =
    t.background === "dots" ? { backgroundImage: "radial-gradient(var(--pp-line) 1px, transparent 1px)", backgroundSize: "16px 16px" }
      : t.background === "grid" ? { backgroundImage: "linear-gradient(var(--pp-line-2) 1px, transparent 1px), linear-gradient(90deg, var(--pp-line-2) 1px, transparent 1px)", backgroundSize: "24px 24px" }
        : {}

  return (
    <div
      className={cn(profileFontVars, "min-h-full px-4 py-8 text-[var(--pp-text)] sm:py-14")}
      style={{ ...themeStyle(t), background: "var(--pp-page)", fontFamily: "var(--pp-font)", ...bg }}
    >
      <div className="mx-auto grid max-w-[520px] gap-4">
        <article className="overflow-hidden rounded-2xl border border-[var(--pp-line)] bg-[var(--pp-card)] text-sm shadow-[0_1px_3px_rgba(17,17,17,.05),0_30px_70px_-28px_rgba(17,17,17,.28)]">
          <div
            className="h-24 sm:h-28"
            style={{ backgroundColor: "var(--pp-cover)", backgroundImage: "linear-gradient(var(--pp-line) 1px, transparent 1px), linear-gradient(90deg, var(--pp-line) 1px, transparent 1px)", backgroundSize: "20px 20px" }}
          />
          <div className="flex flex-col items-start px-5 pb-6 sm:px-7 sm:pb-7">
            {p.logo_url ? (
              <img src={p.logo_url} alt="" className="-mt-11 size-[88px] rounded-full border-4 border-[var(--pp-card)] bg-[var(--pp-soft)] object-cover" />
            ) : (
              <div className="-mt-11 grid size-[88px] place-items-center rounded-full border-4 border-[var(--pp-card)] text-2xl font-semibold" style={t.accent === DEFAULT_THEME.accent && t.background !== "night" ? { background: "#F6D7C8", color: "#111111b3" } : { background: "var(--pp-accent-soft)", color: "var(--pp-ink)" }}>
                {initials(p.name)}
              </div>
            )}
            <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[var(--pp-ink)]">{p.name}</h1>
            {p.headline || p.location ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[var(--pp-muted)]">
                {p.location ? <MapPin className="size-3.5 shrink-0" /> : null}
                {[p.headline, p.location].filter(Boolean).join(" · ")}
              </p>
            ) : null}
            {p.specialisms.length ? (
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {p.specialisms.map((s) => <li key={s} className="rounded-md border border-[var(--pp-line)] px-2 py-px text-xs font-medium">{s}</li>)}
              </ul>
            ) : null}

            {p.bio ? <p className="mt-5 text-[15px] leading-relaxed whitespace-pre-line opacity-90">{p.bio}</p> : null}

            {p.services.length ? (
              <ul className="mt-5 w-full border-t border-[var(--pp-line-2)]">
                {p.services.map((s) => (
                  <li key={s.name} className="flex items-center justify-between gap-4 border-b border-[var(--pp-line-2)] py-3">
                    <span className="grid min-w-0 leading-snug">
                      <b className="font-semibold text-[var(--pp-ink)]">{s.name}</b>
                      {s.description ? <small className="text-[13px] text-[var(--pp-muted)]">{s.description}</small> : null}
                    </span>
                    <b className="shrink-0 font-semibold text-[var(--pp-ink)] tabular-nums">{formatMoney(s.price_pence, p.currency)}{INTERVAL_LABEL[s.billing_interval]}</b>
                  </li>
                ))}
              </ul>
            ) : null}

            {buttons.length || p.links.length ? (
              <ul className="mt-5 grid w-full gap-2">
                {buttons.map((b, i) => (
                  <li key={b.label}>
                    <StackButton href={b.href} external={b.external} kind={i === 0 ? (outline ? "accent-outline" : "accent") : outline ? "outline" : "soft"}>
                      <b.icon className="size-4" /> {b.label}
                    </StackButton>
                  </li>
                ))}
                {p.links.map((l) => (
                  <li key={l.url}>
                    <StackButton href={l.url} external kind={outline ? "outline" : "soft"}>
                      <Link2 className="size-4 opacity-60" />
                      <span className="min-w-0 flex-1 truncate text-left">{l.label}</span>
                      <span className="hidden truncate text-xs font-normal opacity-55 sm:inline">{hostOf(l.url)}</span>
                      <ArrowUpRight className="size-4 opacity-50" />
                    </StackButton>
                  </li>
                ))}
              </ul>
            ) : null}

            {p.qualifications.length ? <Qualifications list={p.qualifications} /> : null}
          </div>
        </article>

        {p.form ? (
          <section id="enquire" className="scroll-mt-6 rounded-2xl border border-[var(--pp-line)] bg-[var(--pp-card)] p-5 shadow-[0_1px_3px_rgba(17,17,17,.05)] sm:p-7">
            <h2 className="text-lg font-semibold tracking-[-0.01em] text-[var(--pp-ink)]">{p.form.title}</h2>
            {p.form.intro ? <p className="mt-1 text-sm text-[var(--pp-muted)]">{p.form.intro}</p> : null}
            <div className="mt-5"><EnquiryForm handle={p.handle} form={p.form} preview={preview} /></div>
          </section>
        ) : null}

        <footer className="py-2 text-center text-xs text-[var(--pp-muted)]">
          Powered by <a href="https://www.ourpractice.co" className="font-medium text-[var(--pp-ink)] underline-offset-2 hover:underline">Practice</a>
        </footer>
      </div>
    </div>
  )
}

function StackButton({ href, external, kind, children }: { href: string; external: boolean; kind: "accent" | "accent-outline" | "soft" | "outline"; children: React.ReactNode }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={cn(
        "flex h-12 w-full items-center justify-center gap-2 rounded-[var(--pp-radius)] border px-4 text-[15px] font-medium transition-[filter,background-color] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pp-accent)]",
        kind === "accent" && "border-transparent bg-[var(--pp-accent)] text-[var(--pp-on-accent)]",
        kind === "accent-outline" && "border-[1.5px] border-[var(--pp-accent)] bg-[var(--pp-card)] text-[var(--pp-accent)] hover:bg-[var(--pp-accent-soft)] hover:brightness-100",
        kind === "soft" && "border-transparent bg-[var(--pp-accent-soft)] text-[var(--pp-ink)]",
        kind === "outline" && "border-[var(--pp-line)] bg-[var(--pp-card)] text-[var(--pp-ink)] hover:bg-[var(--pp-soft)] hover:brightness-100",
      )}
    >
      {children}
    </a>
  )
}

function Qualifications({ list }: { list: PublicQualification[] }) {
  const anyVerified = list.some((q) => q.verified)
  return (
    <section className="mt-7 w-full" aria-labelledby="quals">
      <h2 id="quals" className="text-xs font-semibold tracking-wide text-[var(--pp-muted)] uppercase">Qualifications</h2>
      <ul className="mt-3 grid gap-2">
        {list.map((q, i) => <QualificationCard key={`${q.title}-${i}`} q={q} />)}
      </ul>
      {anyVerified ? (
        <p className="mt-3 text-xs leading-relaxed text-[var(--pp-muted)]">
          <BadgeCheck className="-mt-0.5 mr-1 inline size-3.5 text-[#157A43]" />
          Verified means Practice checked it on a public register or saw the certificate. Others are as the coach describes them.
        </p>
      ) : null}
    </section>
  )
}

function QualificationCard({ q }: { q: PublicQualification }) {
  const register = registerFor(q.register_url)
  const when = q.verified_at ? new Date(q.verified_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : null
  return (
    <li className="flex gap-3 rounded-xl border border-[var(--pp-line)] p-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-lg" style={{ background: "var(--pp-accent-soft)", color: "var(--pp-ink)" }}>
        <Award className="size-5" />
      </div>
      <div className="min-w-0 flex-1 leading-snug">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <b className="font-semibold text-[var(--pp-ink)]">{q.title}</b>
          {q.verified ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F6EE] px-2 py-0.5 text-[11px] font-semibold text-[#157A43]">
              <BadgeCheck className="size-3.5" /> Verified
            </span>
          ) : null}
        </div>
        <div className="text-[13px] text-[var(--pp-muted)]">{[q.awarding_body, q.year].filter(Boolean).join(" · ")}</div>
        {q.verified ? (
          <div className="mt-1 text-xs text-[var(--pp-muted)]">{verifiedLabel(q.verified_method, q.register_url)}{when ? `, ${when}` : ""}</div>
        ) : null}
        {q.register_url ? (
          <a href={q.register_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-0.5 text-xs font-medium text-[var(--pp-ink)] underline-offset-2 hover:underline">
            {register ? `See it on the ${register.name} register` : "See it on the register"} <ArrowUpRight className="size-3" />
          </a>
        ) : null}
      </div>
    </li>
  )
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}
