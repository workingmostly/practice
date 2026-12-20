import { Fragment } from "react"
import { ArrowUpRight, BadgeCheck, Globe, MapPin } from "lucide-react"
import { formatMoney, initials } from "@/lib/format"
import { INTERVAL_LABEL, type PublicProfile, type PublicQualification } from "@/lib/profile"
import { DEFAULT_THEME, themeStyle } from "@/lib/profile-theme"
import { registerFor, verifiedLabel } from "@/lib/qualifications"
import { cn } from "@/lib/utils"
import { ProfileCta } from "./profile-cta"
import { VerifiedTick } from "./verified-tick"
import { profileFontVars } from "./profile-fonts"

/**
 * A coach's public page. The marketing site shows it as a phone-sized browser window (apps/site,
 * `.profile` in styles.css); this is the page inside that window, with the same sizes and colours:
 * a gridded cover across the top, the photo overlapping it, tags, services as rows and one strong
 * button that opens the enquiry form beneath it, then links and qualifications as the same rows. Enlarged 1.14× on big screens, as
 * the website does. Takes on the coach's branding. Also the editor's live preview, which draws
 * the browser window around it.
 */
export function PublicProfileView({ p, preview = false }: { p: PublicProfile; preview?: boolean }) {
  // Headline, then where and Online, each with its own icon. Spaced, not dotted: the line can wrap.
  const meta = [
    p.headline ? { key: "headline", node: <span>{p.headline}</span> } : null,
    p.location ? { key: "location", node: <span className="inline-flex items-center gap-1"><MapPin className="size-3 shrink-0" aria-hidden />{p.location}</span> } : null,
    p.online ? { key: "online", node: <span className="inline-flex items-center gap-1"><Globe className="size-3 shrink-0" aria-hidden />Online</span> } : null,
  ].filter((m) => m !== null)
  const t = p.theme
  const hasCta = !!(p.booking_url || p.form)
  // The cover: the website's 20px grid by default, or dots, or plain.
  const pattern =
    t.background === "grid" || t.background === "night" ? { backgroundImage: "linear-gradient(var(--pp-line) 1px, transparent 1px), linear-gradient(90deg, var(--pp-line) 1px, transparent 1px)", backgroundSize: "20px 20px" }
      : t.background === "dots" ? { backgroundImage: "radial-gradient(var(--pp-dot) 1px, transparent 1px)", backgroundSize: "16px 16px" }
        : {}

  return (
    <div
      className={cn(profileFontVars, "min-h-full bg-[var(--pp-card)] text-[13px] leading-[1.55] text-[var(--pp-text)] antialiased")}
      style={{ ...themeStyle(t), fontFamily: "var(--pp-font)" }}
    >
      <div>
        <div className={cn("h-[84px] border-b border-[var(--pp-line-2)]", !preview && "min-[1101px]:h-24")} style={{ backgroundColor: "var(--pp-cover)", ...pattern }} />
      </div>
      <div className={cn("mx-auto max-w-[440px]", !preview && "min-[1101px]:[zoom:1.14]")}>
        <article>
          <div className="flex flex-col items-start px-[18px] pb-[18px]">
            <div className="relative -mt-8 flex w-full flex-col items-start">
            {p.logo_url ? (
              <img src={p.logo_url} alt="" className="size-16 rounded-full border-[3px] border-[var(--pp-card)] bg-[var(--pp-soft)] object-cover" />
            ) : (
              <div className="grid size-16 place-items-center rounded-full border-[3px] border-[var(--pp-card)] text-xl font-semibold tracking-[.02em]" style={t.accent === DEFAULT_THEME.accent && t.background !== "night" ? { background: "#F6D7C8", color: "#111111b3" } : { background: "var(--pp-accent-soft)", color: "var(--pp-ink)" }}>
                {initials(p.name)}
              </div>
            )}
            <h1 className="mt-2 text-lg leading-[1.55] font-semibold tracking-[-0.02em] text-[var(--pp-ink)]">
              {p.name}
              {p.verified_at ? <>{" "}<VerifiedTick at={p.verified_at} /></> : null}
            </h1>
            {meta.length ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[var(--pp-muted)]">
                {meta.map((m) => <Fragment key={m.key}>{m.node}</Fragment>)}
              </p>
            ) : null}
            {p.specialisms.length ? (
              <ul className="mt-3 flex flex-wrap gap-[5px]">
                {p.specialisms.map((s) => <li key={s} className="rounded-md border border-[var(--pp-line)] px-[7px] py-px text-xs/[1.55] font-medium">{s}</li>)}
              </ul>
            ) : null}

            {p.bio ? <p className="mt-3 whitespace-pre-line text-[var(--pp-body)]">{p.bio}</p> : null}
            </div>

            {p.services.length ? (
              <ul className="mt-3.5 w-full border-t border-[var(--pp-line-2)]">
                {p.services.map((s) => (
                  <li key={s.name} className="flex items-center justify-between gap-4 border-b border-[var(--pp-line-2)] py-2.5">
                    <span className="flex min-w-0 flex-col leading-[1.3]">
                      <b className="font-semibold text-[var(--pp-ink)]">{s.name}</b>
                      {s.description ? <small className="text-xs/[1.3] text-[var(--pp-muted)]">{s.description}</small> : null}
                    </span>
                    <b className="shrink-0 font-semibold text-[var(--pp-ink)]">{formatMoney(s.price_pence, p.currency)}{INTERVAL_LABEL[s.billing_interval]}</b>
                  </li>
                ))}
              </ul>
            ) : null}

            {hasCta ? (
              <div className="mt-3.5 w-full">
                <ProfileCta handle={p.handle} booking={p.booking_url} form={p.form} outline={t.button_fill === "outline"} preview={preview} />
              </div>
            ) : null}

            {p.links.length ? (
              <ul className="mt-[18px] w-full border-t border-[var(--pp-line-2)]">
                {p.links.map((l) => (
                  <li key={l.url + l.label} className="border-b border-[var(--pp-line-2)]">
                    <a href={l.url} target="_blank" rel="noreferrer" className="group flex items-center justify-between gap-4 py-2.5 font-semibold text-[var(--pp-ink)]">
                      <span className="min-w-0 truncate underline-offset-2 group-hover:underline">{l.label}</span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-[var(--pp-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}

            {p.qualifications.length ? (
              <div className="w-full"><Qualifications list={p.qualifications} /></div>
            ) : null}

          </div>
        </article>

        <footer className="pt-2 pb-8 text-center text-xs/[1.55] text-[var(--pp-muted)]">
          Powered by <a href="https://www.ourpractice.co" className="font-medium text-[var(--pp-ink)] underline-offset-2 hover:underline">Practice</a>
        </footer>
      </div>
    </div>
  )
}

function Qualifications({ list }: { list: PublicQualification[] }) {
  const anyVerified = list.some((q) => q.verified)
  return (
    <section className="mt-[18px] w-full" aria-labelledby="quals">
      <h2 id="quals" className="text-xs/[1.55] text-[var(--pp-muted)]">Qualifications</h2>
      <ul className="mt-1.5 border-t border-[var(--pp-line-2)]">
        {list.map((q, i) => <QualificationRow key={`${q.title}-${i}`} q={q} />)}
      </ul>
      {anyVerified ? (
        <p className="mt-2.5 text-xs/[1.55] leading-relaxed text-[var(--pp-muted)]">
          Verified means Practice checked it on a public register or saw the certificate. Others are as the coach describes them.
        </p>
      ) : null}
    </section>
  )
}

function QualificationRow({ q }: { q: PublicQualification }) {
  const register = registerFor(q.register_url)
  const when = q.verified_at ? new Date(q.verified_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : null
  const sub = [q.awarding_body, q.year].filter(Boolean).join(" · ")
  return (
    <li className="flex items-start justify-between gap-3 border-b border-[var(--pp-line-2)] py-2.5 leading-[1.3]">
      <div className="min-w-0">
        <b className="font-semibold text-[var(--pp-ink)]">{q.title}</b>
        {sub ? <div className="text-xs/[1.55] text-[var(--pp-muted)]">{sub}</div> : null}
        {q.verified ? <div className="mt-0.5 text-xs/[1.55] text-[var(--pp-muted)]">{verifiedLabel(q.verified_method, q.register_url)}{when ? `, ${when}` : ""}</div> : null}
        {q.register_url ? (
          <a href={q.register_url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-0.5 text-xs/[1.55] font-medium text-[var(--pp-ink)] underline-offset-2 hover:underline">
            {register ? `See it on the ${register.name} register` : "See it on the register"} <ArrowUpRight className="size-3" />
          </a>
        ) : null}
      </div>
      {q.verified ? (
        <span className="mt-px inline-flex shrink-0 items-center gap-1 rounded-md bg-[#E8F6EE] px-1.5 py-px text-[11px]/[1.55] font-medium text-[#157A43]">
          <BadgeCheck className="size-3" /> Verified
        </span>
      ) : null}
    </li>
  )
}
