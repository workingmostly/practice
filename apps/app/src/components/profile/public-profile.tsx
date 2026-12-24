import { Fragment } from "react"
import { ArrowRight, ArrowUpRight, BadgeCheck, Globe, MapPin } from "lucide-react"
import { formatMoney, initials } from "@/lib/format"
import { INTERVAL_LABEL, socialLinks, type PublicProfile, type PublicQualification } from "@/lib/profile"
import { DEFAULT_THEME, themeStyle } from "@/lib/profile-theme"
import { registerFor, verifiedLabel } from "@/lib/qualifications"
import { cn } from "@/lib/utils"
import { AcceptingBadge } from "./accepting-badge"
import { ProfileCta } from "./profile-cta"
import { FormStep, OnStep, ProfileSteps, StepArea } from "./profile-steps"
import { SOCIAL_ICON } from "./social-icons"
import { VerifiedTick } from "./verified-tick"
import { profileFontVars } from "./profile-fonts"

/**
 * A coach's public page. The marketing site shows it as a phone-sized browser window (apps/site,
 * `.profile` in styles.css); this is the page inside that window, with the same sizes and colours:
 * a gridded cover across the top, the photo overlapping it, tags, services as rows and one strong
 * button that opens the enquiry form beneath it, then links and qualifications as the same rows, all
 * in one card on the page colour, like a link-in-bio page. Enlarged 1.14× on big screens, as
 * the website does. Takes on the coach's branding. Also the editor's live preview, which draws
 * the browser window around it.
 */
export function PublicProfileView({ p, preview = false, corner, step }: { p: PublicProfile; preview?: boolean; corner?: React.ReactNode; step?: "profile" | "form" }) {
  // Headline, then where and Online, each with its own icon. Spaced, not dotted: the line can wrap.
  const meta = [
    p.headline ? { key: "headline", node: <span>{p.headline}</span> } : null,
    p.location ? { key: "location", node: <span className="inline-flex items-center gap-1"><MapPin className="size-3 shrink-0" aria-hidden />{p.location}</span> } : null,
    p.online ? { key: "online", node: <span className="inline-flex items-center gap-1"><Globe className="size-3 shrink-0" aria-hidden />Online</span> } : null,
  ].filter((m) => m !== null)
  const t = p.theme
  const hasCta = !!(p.booking_url || p.form)
  const socials = socialLinks(p.socials)
  // The cover: the website's 20px grid by default, or dots, or plain.
  const pattern =
    t.background === "grid" || t.background === "night" ? { backgroundImage: "linear-gradient(var(--pp-line) 1px, transparent 1px), linear-gradient(90deg, var(--pp-line) 1px, transparent 1px)", backgroundSize: "20px 20px" }
      : t.background === "dots" ? { backgroundImage: "radial-gradient(var(--pp-dot) 1px, transparent 1px)", backgroundSize: "16px 16px" }
        : {}

  return (
    <div
      className={cn(profileFontVars, "min-h-full bg-[var(--pp-page)] px-3 pt-3 text-[13px] leading-[1.55] text-[var(--pp-text)] antialiased", !preview && "sm:px-5 sm:pt-10")}
      style={{
        ...themeStyle(t),
        fontFamily: "var(--pp-font)",
        // An optional pattern behind the card (the website hero's dots, or a grid); it stays put as the page scrolls.
        ...(t.page_pattern === "plain" ? {} : {
          backgroundImage: t.page_pattern === "dots" ? "radial-gradient(var(--pp-page-dot) 1px, transparent 1.2px)"
            : "linear-gradient(var(--pp-page-dot) 1px, transparent 1px), linear-gradient(90deg, var(--pp-page-dot) 1px, transparent 1px)",
          backgroundSize: t.page_pattern === "dots" ? "18px 18px" : "24px 24px",
          backgroundAttachment: preview ? undefined : "fixed",
        }),
      }}
    >
      <div className={cn("mx-auto max-w-[440px]", !preview && "min-[1101px]:[zoom:1.14]")}>
        {/* The page as one card on the coach's background, like a link-in-bio page. */}
        <article className="overflow-hidden rounded-[18px] border border-[var(--pp-line)] bg-[var(--pp-card)] shadow-[0_1px_2px_rgb(0_0_0/.04),0_8px_24px_-12px_rgb(0_0_0/.12)]">
          {t.cover_url ? (
            // The coach's photo, a little taller than a pattern so it has room, cropped to fill.
            <div className="relative h-[120px] border-b border-[var(--pp-line-2)] bg-[var(--pp-cover)]">
              <img src={t.cover_url} alt="" className="absolute inset-0 size-full object-cover" />
            </div>
          ) : (
            <div className="h-[84px] border-b border-[var(--pp-line-2)]" style={{ backgroundColor: "var(--pp-cover)", ...pattern }} />
          )}
          <ProfileSteps preview={preview} initial={step}>
          <div className="flex flex-col items-start px-[18px] pb-[18px]">
            <div className="relative -mt-8 flex w-full flex-col items-start">
            <div className="flex w-full">
              {p.logo_url ? (
                <img src={p.logo_url} alt="" className="size-16 rounded-full border-[3px] border-[var(--pp-card)] bg-[var(--pp-soft)] object-cover" />
              ) : (
                <div className="grid size-16 place-items-center rounded-full border-[3px] border-[var(--pp-card)] text-xl font-semibold tracking-[.02em]" style={t.accent === DEFAULT_THEME.accent && t.background !== "night" ? { background: "#F6D7C8", color: "#111111b3" } : { background: "var(--pp-accent-soft)", color: "var(--pp-ink)" }}>
                  {initials(p.name)}
                </div>
              )}
            </div>
            {/* The name, with "Taking clients" on the right of its line when the coach has it on. */}
            <div className="mt-2 flex w-full items-start justify-between gap-3">
              <h1 className="min-w-0 text-lg leading-[1.55] font-semibold tracking-[-0.02em] text-[var(--pp-ink)]">
                {p.name}
                {p.verified_at ? <>{" "}<VerifiedTick at={p.verified_at} /></> : null}
              </h1>
              {p.accepting_clients ? <span className="flex h-[calc(1.125rem*1.55)] shrink-0 items-center"><AcceptingBadge /></span> : null}
            </div>
            {meta.length ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[var(--pp-muted)]">
                {meta.map((m) => <Fragment key={m.key}>{m.node}</Fragment>)}
              </p>
            ) : null}
            </div>

            {p.specialisms.length ? (
              /* Plain information, like the line above: dark text with dots between, no chips, so nothing
                 looks clickable or greyed out. Every tag has its dot in front; the list is pulled left by one
                 dot and clipped, so the dot starting each line (wrapped ones too) is hidden. */
              <div className="mt-2.5 w-full overflow-hidden">
                <ul className="-ml-4 flex flex-wrap items-center text-xs/[1.6] font-medium text-[var(--pp-text)]" aria-label="Specialisms">
                  {p.specialisms.map((s) => (
                    <li key={s} className="flex items-center">
                      <span className="w-4 text-center text-[var(--pp-muted)] opacity-60" aria-hidden>·</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Everything below the name and tags is the profile step: the enquiry form takes its place. */}
            <StepArea>
            <OnStep step="profile">
            <div className="flex w-full flex-col items-start">
            {p.bio ? <p className="mt-3 whitespace-pre-line text-[var(--pp-body)]">{p.bio}</p> : null}

            {socials.length ? (
              <ul className="mt-3 flex gap-1.5" aria-label="Socials">
                {socials.map((l) => {
                  const Icon = SOCIAL_ICON[l.kind]
                  return (
                    <li key={l.kind}>
                      <a href={l.href} target={l.kind === "email" || l.kind === "phone" ? undefined : "_blank"} rel="noreferrer" aria-label={l.label} title={l.label}
                        className="grid size-8 place-items-center rounded-full border border-[var(--pp-line)] text-[var(--pp-ink)] transition-colors hover:bg-[var(--pp-soft)]">
                        <Icon className="size-[15px]" />
                      </a>
                    </li>
                  )
                })}
              </ul>
            ) : null}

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
                <ProfileCta booking={p.booking_url} form={p.form} outline={t.button_fill === "outline"} />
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
            </OnStep>

            {p.form ? <FormStep handle={p.handle} form={p.form} preview={preview} /> : null}
            </StepArea>

          </div>
          </ProfileSteps>
        </article>

        {t.powered_by ? (
        <footer className="pt-4 pb-8 text-center text-xs/[1.55] text-[var(--pp-page-muted)]">
          Powered by{" "}
          <a href="https://www.ourpractice.co" className="inline-flex items-center gap-[3px] align-bottom font-medium text-[var(--pp-page-ink)] underline-offset-2 hover:underline">
            {/* The Practice glyph, as on the website's nav: in the text's colour, the height of its capitals. */}
            <svg viewBox="0 0 26 20" className="h-[0.75em] w-auto shrink-0" aria-hidden>
              <path fill="currentColor" d="M13 10V5a5 5 0 0 1 5-5h6.5A1.5 1.5 0 0 1 26 1.5V5a5 5 0 0 1-5 5zM13 10v5a5 5 0 0 1-5 5H1.5A1.5 1.5 0 0 1 0 18.5V15a5 5 0 0 1 5-5z" />
            </svg>
            Practice
          </a>
          {/* For coaches who like the page: the website's sign-up section, tagged so visits from profiles can be counted. */}
          <span aria-hidden className="mx-1.5">·</span>
          <a href="https://www.ourpractice.co/?ref=profile#start" className="inline-flex items-center gap-0.5 align-bottom font-medium text-[var(--pp-page-ink)] underline-offset-2 hover:underline">
            Start your own <ArrowRight className="size-3 shrink-0" aria-hidden />
          </a>
        </footer>
        ) : <div className="h-8" />}
      </div>
      {/* The QR code to open the page on a phone, on the real page only: it takes on the coach's colours here. */}
      {corner}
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
