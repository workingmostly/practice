"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { Check, Copy, Eye, Globe, ImagePlus, Loader2, Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { requestVerification, saveProfile, saveQualifications, setHandle, setPublished, setProfileServices, uploadImage } from "@/app/(app)/profile/actions"
import { checkDomain } from "@/app/(app)/profile/domain-actions"
import type { IdentityCheck, SavedQualification } from "@/lib/data/profile"
import Link from "next/link"
import type { BillingService } from "@/components/billing/services-card"
import { INTERVAL_LABEL, PROFILE_DOMAINS, PROFILE_HOST, instagramUsername, youtubeUrl, type PublicProfile, type Socials } from "@/lib/profile"
import type { Offers } from "@/lib/offers"
import { tagGroupsFor } from "@/lib/profile-tags"
import type { ProfileTheme } from "@/lib/profile-theme"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { OwnDomain } from "@/lib/domains"
import type { Plan } from "@/lib/plan"
import { BrandingEditor } from "./branding-editor"
import { askDomain, OwnDomainDialog, OwnDomainRow } from "./own-domain"
import { PoweredBy } from "./powered-by"
import { AcceptingDot } from "./accepting-badge"
import { TagPicker } from "./tag-picker"
import { InstagramIcon, WhatsAppIcon, YouTubeIcon } from "./social-icons"
import { IdentityCheckCard } from "./identity-check"
import { LocationPicker } from "./location-picker"
import { PracticeGlyph } from "@/components/practice-glyph"
import { PayPreview, sampleRequest } from "@/components/pay/pay-preview"
import { PhonePreview } from "./editor-with-preview"
import { QualificationsEditor, stillVerified, toDraft, type QualificationDraft } from "./qualifications-editor"
import { PublicProfileView } from "./public-profile"

type Basics = {
  name: string; headline: string; bio: string; location: string; online: boolean; accepting: boolean; specialisms: string[]
  links: { label: string; url: string }[]; booking_url: string; logo_url: string
  /** As typed: tidied into a username, a channel address, an email and a phone number when saved. */
  socials: { instagram: string; youtube: string; email: string; phone: string; whatsapp: string }
}

/** The socials as saved and shown: Instagram as a username, YouTube as a link, empty ones left out. */
function tidySocials(s: Basics["socials"]): Socials {
  const out: Socials = {}
  const ig = instagramUsername(s.instagram)
  const yt = youtubeUrl(s.youtube)
  const email = s.email.trim()
  const phone = s.phone.trim().replace(/\s+/g, " ")
  if (ig) out.instagram = ig
  if (yt) out.youtube = yt
  if (email) out.email = email
  if (phone) out.phone = phone
  const whatsapp = s.whatsapp.trim().replace(/\s+/g, " ")
  if (whatsapp) out.whatsapp = whatsapp
  return out
}

export function ProfileEditor({
  handle: initialHandle, currency, published: initialPublished, basics: initialBasics, services, form,
  theme: initialTheme, qualifications: initialQualifications, identity, offers, plan, domain: initialDomain, design = false, paymentNote = null,
}: {
  handle: string
  currency: string
  published: boolean
  basics: Basics
  /** The practice's services, set up in Billing; the profile shows the ones switched on here. */
  services: BillingService[]
  form: PublicProfile["form"]
  theme: ProfileTheme
  /** The coach's note on payment pages, for the preview of one. */
  paymentNote?: string | null
  qualifications: SavedQualification[]
  identity: IdentityCheck
  /** What the practice coaches: its tag suggestions come first. */
  offers: Offers
  /** Pro can hide "Powered by Practice", and use their own domain. */
  plan: Plan
  domain: OwnDomain | null
  /** Open on Design, for links to something in it. */
  design?: boolean
}) {
  const tagGroups = useMemo(() => tagGroupsFor(offers), [offers])
  const [b, setB] = useState(initialBasics)
  const [shown, setShown] = useState<string[]>(() => services.filter((s) => s.published).map((s) => s.id))
  const [published, setPub] = useState(initialPublished)
  const [dirty, setDirty] = useState(false)
  const [saving, startSave] = useTransition()
  const [publishing, setPublishing] = useState(false)
  const [uploading, startUpload] = useTransition()
  const [theme, setTheme] = useState(initialTheme)
  const [quals, setQuals] = useState<QualificationDraft[]>(() => initialQualifications.map(toDraft))
  const [requesting, setRequesting] = useState<string | null>(null)
  const [view, setView] = useState<"profile" | "form" | "pay">("profile")
  const [tab, setTab] = useState<"content" | "design">(design ? "design" : "content")
  const [copied, setCopied] = useState(false)
  const [handle, setHandle_] = useState(initialHandle)
  const [domain, setDomain] = useState(initialDomain)
  const [domainOpen, setDomainOpen] = useState(false)
  // They may have added the DNS records since they were last here.
  const unfinished = Boolean(initialDomain && !initialDomain.live && plan.owner)
  useEffect(() => {
    if (unfinished) checkDomain().then((r) => { if ("status" in r && r.status?.live) setDomain({ domain: r.status.domain, live: true }) }, () => {})
  }, [unfinished])
  const [addressOpen, setAddressOpen] = useState(false)
  const [newHandle, setNewHandle] = useState(initialHandle)
  const [handleError, setHandleError] = useState<string | null>(null)
  const [changingHandle, setChangingHandle] = useState(false)
  const addressRef = useRef<HTMLDivElement>(null)
  // The preview stays where it starts as you scroll: below the page's sticky header, with the same
  // gap the page leaves above it at the top.
  const stickyRef = useRef<HTMLDivElement>(null)
  const [stickyTop, setStickyTop] = useState(112)
  useEffect(() => {
    const el = stickyRef.current
    const main = el?.closest("main")
    if (!el || !main) return
    const header = main.querySelector<HTMLElement>(":scope > header.sticky")
    // Where the column starts in the page (its grid row), not where sticking has moved it to.
    const measure = () => {
      const row = el.parentElement!.getBoundingClientRect().top
      setStickyTop(Math.round(row - main.getBoundingClientRect().top + main.scrollTop))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (header) ro.observe(header)
    return () => ro.disconnect()
  }, [])
  // The last saved state, for Discard.
  const [saved, setSaved] = useState(() => ({ b: initialBasics, shown, theme: initialTheme, quals: initialQualifications.map(toDraft) }))

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const edit = (patch: Partial<Basics>) => { setB((x) => ({ ...x, ...patch })); setDirty(true) }
  const editTheme = (patch: Partial<ProfileTheme>) => { setTheme((t) => ({ ...t, ...patch })); setDirty(true) }
  const editQuals = (list: QualificationDraft[]) => { setQuals(list); setDirty(true) }
  const ask = async (id: string, yes: boolean) => {
    setRequesting(id)
    const res = await requestVerification(id, yes)
    setRequesting(null)
    if (res.error) return void toast.error(res.error)
    setQuals(res.list!.map(toDraft))
    toast.success(yes ? "Sent to Practice to verify" : "Request withdrawn")
  }
  // The main button: a booking link replaces the enquiry form. The link typed is kept while switching back and forth.
  const [useLink, setUseLink] = useState(() => Boolean(initialBasics.booking_url.trim()))
  const [linkTouched, setLinkTouched] = useState(false)
  const lastLink = useRef(initialBasics.booking_url)
  const chooseLink = (on: boolean) => {
    if (on === useLink) return
    setUseLink(on); setLinkTouched(true)
    if (on) edit({ booking_url: lastLink.current })
    else { lastLink.current = b.booking_url; edit({ booking_url: "" }) }
  }
  const showService = (id: string, on: boolean) => { setShown((x) => (on ? [...x, id] : x.filter((y) => y !== id))); setDirty(true) }
  const opt = (s: string) => (s.trim() ? s.trim() : null)

  const save = () => startSave(async () => {
    const res = await saveProfile({
      name: b.name, headline: opt(b.headline), bio: opt(b.bio), location: opt(b.location), offers_online: b.online, accepting_clients: b.accepting, specialisms: b.specialisms,
      links: b.links.filter((l) => l.label.trim() || l.url.trim()), booking_url: opt(b.booking_url), logo_url: opt(b.logo_url),
      socials: tidySocials(b.socials),
      profile_appearance: theme.appearance, profile_accent: theme.accent, profile_background: theme.background, profile_button_shape: theme.button_shape,
      profile_button_fill: theme.button_fill, profile_font: theme.font, profile_cover_url: theme.cover_url, profile_page_color: theme.page_color, profile_page_pattern: theme.page_pattern, profile_powered_by: theme.powered_by,
    })
    if (res.error) return void toast.error(res.error)
    const res2 = await setProfileServices(shown)
    if (res2.error) return void toast.error(res2.error)
    const res3 = await saveQualifications(quals.filter((q) => q.title.trim() || q.awarding_body.trim()).map((q) => ({
      id: q.id, title: q.title, awarding_body: q.awarding_body, year: q.year ? Number(q.year) : null,
      certificate_number: opt(q.certificate_number), register_url: opt(q.register_url), certificate_path: q.certificate_path, published: q.published,
    })))
    if (res3.error) return void toast.error(res3.error)
    const savedQuals = res3.list!.map(toDraft)
    setQuals(savedQuals)
    setSaved({ b, shown, theme, quals: savedQuals })
    setDirty(false)
    toast.success("Profile saved")
  })

  const preview: PublicProfile = {
    name: b.name || "Your name", handle, logo_url: b.logo_url || null, headline: b.headline || null, bio: b.bio || null,
    location: b.location || null, online: b.online, accepting_clients: b.accepting, specialisms: b.specialisms, links: b.links.filter((l) => l.label && l.url), socials: tidySocials(b.socials),
    booking_url: b.booking_url || null, currency, theme: { ...theme, powered_by: theme.powered_by || !plan.live },
    // The tick is for the name we checked: an unsaved new name previews without it.
    verified_at: identity.status === "verified" && b.name.trim() === saved.b.name.trim() ? identity.reviewedAt : null,
    qualifications: quals.filter((q) => q.published && q.title.trim()).map((q) => {
      const verified = stillVerified(q)
      return {
        title: q.title, awarding_body: q.awarding_body, year: q.year ? Number(q.year) : null, register_url: q.register_url.trim() || null,
        verified, verified_method: verified ? (q.verified_method as "register" | "certificate") : null, verified_at: verified ? q.reviewed_at : null,
      }
    }),
    services: services.filter((s) => shown.includes(s.id)).map((s) => ({ name: s.name, description: s.description, price_pence: s.price_pence, billing_interval: s.billing_interval })),
    form,
  }

  const discard = () => {
    setB(saved.b); setUseLink(Boolean(saved.b.booking_url.trim())); lastLink.current = saved.b.booking_url; setShown(saved.shown); setTheme(saved.theme); setQuals(saved.quals)
    setDirty(false)
  }
  const url = domain?.live && plan.live ? domain.domain : `${PROFILE_HOST}/${handle}`
  const openDomain = () => { setAddressOpen(false); askDomain(plan, domain, () => setDomainOpen(true)) }
  const openAddress = (open: boolean) => {
    setAddressOpen(open)
    if (open) { setNewHandle(handle); setHandleError(null) }
  }
  const changeHandle = async () => {
    setChangingHandle(true)
    try {
      const res = await setHandle(newHandle)
      if (res.error) setHandleError(res.error)
      else if (res.handle) { setHandle_(res.handle); setAddressOpen(false); if (res.handle !== handle) toast.success(`Your address is now ${PROFILE_HOST}/${res.handle}`) }
    } catch {
      setHandleError("Couldn't change your address. Check your connection and try again.")
    } finally {
      setChangingHandle(false)
    }
  }
  // Flips straight away and saves in the background; flips back if the save fails.
  const publish = async (v: boolean) => {
    if (publishing) return
    setPub(v)
    setPublishing(true)
    try {
      const res = await setPublished(v)
      if (res.error) { setPub(!v); toast.error(res.error) }
      else toast.success(v ? "Your profile is live" : "Your profile is hidden")
    } catch {
      setPub(!v)
      toast.error("Couldn't change that. Check your connection and try again.")
    } finally {
      setPublishing(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      toast.success("Link copied to your clipboard", { description: published ? `https://${url}` : "It opens once you publish your profile." })
    } catch {
      toast.error("Couldn't copy your link", { description: `https://${url}` })
    }
  }
  // Above the preview: live or hidden, and copy the link.
  // The preview, with its status and the switch above the phone.
  const panel = (phone: React.ReactNode, className?: string) => (
    <div className={cn("mx-auto flex w-full max-w-[360px] flex-col gap-3", className)}>
      <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border bg-background px-3.5 py-3 shadow-[0_1px_2px_rgba(17,17,17,.04)] transition-colors", published ? "border-emerald-500/30 bg-emerald-50/60 dark:border-emerald-500/20 dark:bg-emerald-500/8" : "border-hairline")}>
        <span className="relative flex size-2.5 shrink-0">
          {published ? <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60" /> : null}
          <span className={cn("relative size-2.5 rounded-full", published ? "bg-emerald-500" : "bg-muted-foreground/40")} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-medium">{published ? "Your profile is live" : "Your profile is hidden"}</span>
          <span className="block text-xs text-muted-foreground">{published ? "Anyone with your link can see it." : "Only you can see it. Switch on to publish."}</span>
        </span>
        <Switch live checked={published} onCheckedChange={publish} aria-label="Published" />
      </label>
      <h2 className="mt-2 px-1 text-sm font-medium">Preview</h2>
      <div className="-mt-1 min-h-0 flex-1">{phone}</div>
    </div>
  )
  // The phone's address bar, as on the website: copy straight from it, or open it to change the address.
  const bar = (
    <div className="flex shrink-0 items-center justify-center border-b border-[#ece9e3] bg-[#faf9f7] px-3 py-[9px] text-xs/[1.55] text-[#6f6b65] dark:border-border dark:bg-secondary dark:text-muted-foreground">
      <Popover open={addressOpen} onOpenChange={openAddress}>
        <PopoverAnchor asChild>
          {/* One row, one rhythm: 14px icons, 6px apart. The address and the copy icon copy; the pencil edits it. */}
          <div ref={addressRef} className="flex min-w-0 items-center gap-1.5">
            <button type="button" className="flex min-w-0 items-center gap-1.5 hover:text-[#1f1e1c] dark:hover:text-foreground" title="Copy your profile link" onClick={copy}>
              <PracticeGlyph className="h-2 w-auto shrink-0 text-[#111] dark:text-foreground" />
              <span className="truncate">{url}</span>
            </button>
            <span className="-mx-[3px] flex shrink-0 items-center">
              <button type="button" className="-my-[3px] grid size-5 place-items-center rounded hover:bg-[#eeebe6] dark:hover:bg-white/10 hover:text-[#1f1e1c] dark:hover:text-foreground" aria-label="Copy your profile link" onClick={copy}>
                {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              </button>
              <button type="button" className="-my-[3px] grid size-5 place-items-center rounded hover:bg-[#eeebe6] dark:hover:bg-white/10 hover:text-[#1f1e1c] dark:hover:text-foreground" aria-label="Change your address" aria-expanded={addressOpen} onClick={() => openAddress(!addressOpen)}>
                <Pencil className="size-3.5" />
              </button>
            </span>
          </div>
        </PopoverAnchor>
        <PopoverContent align="center" className="w-[min(340px,calc(100vw-2rem))]" onInteractOutside={(e) => { if (addressRef.current?.contains(e.target as Node)) e.preventDefault() }}>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); changeHandle() }}>
            <div className="text-sm font-medium">Your address</div>
            <div className="grid gap-1.5">
              <Label htmlFor="pf-domain" className="text-xs text-muted-foreground">Domain</Label>
              <NativeSelect id="pf-domain" value={PROFILE_HOST} onChange={() => {}} className="w-full">
                {PROFILE_DOMAINS.map((d) => <option key={d.host} value={d.host} disabled={!d.live}>{d.host}{d.live ? "" : " (coming soon)"}</option>)}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pf-handle" className="text-xs text-muted-foreground">Handle</Label>
              <div className="flex items-center rounded-md border border-input bg-background focus-within:ring-3 focus-within:ring-ring/50">
                <span className="pl-3 text-sm text-muted-foreground">{PROFILE_HOST}/</span>
                <input id="pf-handle" value={newHandle} onChange={(e) => { setNewHandle(e.target.value.toLowerCase()); setHandleError(null) }} className="h-9 min-w-0 flex-1 bg-transparent pr-3 text-sm outline-none" maxLength={40} autoComplete="off" spellCheck={false} aria-invalid={!!handleError} />
              </div>
              {handleError ? <p className="text-xs text-destructive">{handleError}</p> : <p className="text-xs text-muted-foreground">Lowercase letters, numbers and hyphens. Your old address will stop working.</p>}
            </div>
            {plan.owner ? <button type="button" onClick={openDomain} className="justify-self-start text-sm font-medium underline underline-offset-2">{domain ? `Manage ${domain.domain}` : "Use your own domain"}</button> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setAddressOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={changingHandle || newHandle.trim() === handle}>{changingHandle ? <Loader2 className="animate-spin" /> : null} Save address</Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  )
  // The design covers what clients are sent too, so the preview can show it there while it's being picked.
  const views = [["profile", "Profile"], ...(preview.form ? [["form", "Enquiry form"] as const] : []), ["pay", "Payment page"]] as const
  const showing = tab === "design" && views.some(([v]) => v === view) ? view : "profile"
  const phone = (
    <div className="flex h-full flex-col gap-3">
      {tab === "design" ? (
        <div className="flex shrink-0 rounded-lg bg-muted p-0.5 in-data-[slot=sheet-content]:bg-background" role="tablist" aria-label="Preview of">
          {views.map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={showing === v} onClick={() => setView(v)}
              className={cn("flex-1 rounded-md py-1 text-xs font-medium whitespace-nowrap", showing === v ? "bg-background shadow-xs in-data-[slot=sheet-content]:bg-muted" : "text-muted-foreground hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {showing === "pay"
        ? <PayPreview className="h-auto max-h-[calc(100dvh-19.75rem)] min-h-0 flex-1" request={sampleRequest({ practice: { name: preview.name, logo_url: preview.logo_url }, theme: preview.theme, note: paymentNote }, currency)} />
        : <PhonePreview bar={bar} className={cn("h-auto min-h-0 flex-1", tab === "design" && "max-h-[calc(100dvh-19.75rem)]")}><PublicProfileView key={showing} p={preview} preview step={showing} /></PhonePreview>}
    </div>
  )

  return (
    <div className="@container">
      <OwnDomainDialog open={domainOpen} onOpenChange={setDomainOpen} domain={domain} onChange={setDomain} />
      <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 @3xl:grid-cols-[minmax(0,1fr)_320px] @4xl:grid-cols-[minmax(0,1fr)_360px] @5xl:gap-14">
        <div className="mx-auto grid w-full max-w-xl min-w-0 grid-cols-1 content-start gap-4">
          <div className="flex rounded-lg bg-muted p-0.5" role="tablist" aria-label="Edit">
            {([["content", "Content"], ["design", "Design"]] as const).map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={tab === v}
                onClick={() => setTab(v)}
                className={cn("flex-1 rounded-md py-1.5 text-sm font-medium", tab === v ? "bg-background shadow-xs" : "text-muted-foreground hover:text-foreground")}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "content" ? (
            <>
              {/* Header: photo, name and the words under it */}
              <Card title="Profile">
                <div className="flex items-center gap-3">
                  <label className="group relative size-16 shrink-0 cursor-pointer overflow-hidden rounded-full bg-muted" title={b.logo_url ? "Change photo" : "Add photo"}>
                    {b.logo_url ? <img src={b.logo_url} alt="" className="size-full object-cover" /> : null}
                    <span className={cn("absolute inset-0 grid place-items-center bg-black/40 text-white transition-opacity", b.logo_url ? "opacity-0 group-hover:opacity-100" : "bg-transparent text-muted-foreground")}>
                      {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        const fd = new FormData()
                        fd.set("file", file)
                        startUpload(async () => {
                          const res = await uploadImage(fd)
                          if (res.error) toast.error(res.error)
                          else edit({ logo_url: res.url! })
                        })
                      }}
                    />
                  </label>
                  <div className="grid min-w-0 flex-1 gap-1">
                    <span className="text-sm font-medium">Photo or logo</span>
                    <span className="text-xs text-muted-foreground">
                      {b.logo_url ? <button type="button" className="hover:text-foreground hover:underline" onClick={() => edit({ logo_url: "" })}>Remove</button> : "Click the circle to add one. PNG, JPG or WebP."}
                    </span>
                  </div>
                </div>
                <Field label="Practice name" id="pf-name">
                  <Input id="pf-name" value={b.name} onChange={(e) => edit({ name: e.target.value })} maxLength={80} placeholder="Jess Carter" />
                  {identity.status === "verified" && b.name.trim() !== saved.b.name.trim() ? (
                    <p className="text-xs text-amber-700 dark:text-amber-400">Saving a new name removes your Verified tick until Practice checks again.</p>
                  ) : null}
                </Field>
                <div className="grid gap-3 @md:grid-cols-2">
                  <Field label="Headline" id="pf-headline"><Input id="pf-headline" value={b.headline} onChange={(e) => edit({ headline: e.target.value })} maxLength={140} placeholder="Strength coach" /></Field>
                  <Field label="Location" id="pf-location"><LocationPicker id="pf-location" value={b.location} onChange={(v) => { if (v !== b.location) edit({ location: v }) }} currency={currency} /></Field>
                </div>
                <label className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                  <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-sm font-medium">I coach online</span>
                    <span className="block text-xs text-muted-foreground">Shows “Online” on your profile, next to your location.</span>
                  </span>
                  <Switch live checked={b.online} onCheckedChange={(v) => edit({ online: v })} aria-label="I coach online" />
                </label>
                <label className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                  <AcceptingDot on={b.accepting} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-sm font-medium">Taking clients</span>
                    <span className="block text-xs text-muted-foreground">Shows a pulsing “Taking clients” badge on your profile. Switch it off when you’re full.</span>
                  </span>
                  <Switch live checked={b.accepting} onCheckedChange={(v) => edit({ accepting: v })} aria-label="Taking clients" />
                </label>
                <Field label="Bio" id="pf-bio"><Textarea id="pf-bio" value={b.bio} onChange={(e) => edit({ bio: e.target.value })} maxLength={4000} className="min-h-24" placeholder="Who you help, how you coach, your background…" /></Field>
                <Field label="Tags" id="pf-tag">
                  <TagPicker id="pf-tag" value={b.specialisms} onChange={(specialisms) => edit({ specialisms })} groups={tagGroups} />
                </Field>
              </Card>

              {/* Services and the main button */}
              <Card title="Services" action={<Button size="sm" variant="ghost" asChild><Link href="/billing?tab=services">Manage in Billing</Link></Button>}>
                {services.length ? (
                  <div className="grid gap-2">
                    {services.map((sv) => (
                      <label key={sv.id} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-sm font-medium">{sv.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {formatMoney(sv.price_pence, currency)}{INTERVAL_LABEL[sv.billing_interval]}{sv.description ? ` · ${sv.description}` : ""}
                          </span>
                        </span>
                        <Switch live checked={shown.includes(sv.id)} onCheckedChange={(v) => showService(sv.id, v)} aria-label={`Show ${sv.name} on profile`} />
                      </label>
                    ))}
                    <p className="text-xs text-muted-foreground">Switch on the ones to show on your profile. Names and prices are edited in Billing.</p>
                  </div>
                ) : (
                  <div className="grid justify-items-start gap-2">
                    <p className="text-sm text-muted-foreground">Your services and prices are set up in Billing, where they&apos;re also used for payment requests. Add one there, then choose here whether to show it.</p>
                    <Button size="sm" variant="outline" asChild><Link href="/billing?tab=services"><Plus /> Add a service in Billing</Link></Button>
                  </div>
                )}
              </Card>

              {/* The main button: the enquiry form, or the coach's own booking link in its place */}
              <Card title="Main button">
                <div role="radiogroup" aria-label="What your main button does" className="grid gap-2 @md:grid-cols-2">
                  <ChoiceTile checked={!useLink} onSelect={() => chooseLink(false)} title="Your enquiry form" detail="Clients fill in your form on the profile. It arrives in your Inbox." />
                  <ChoiceTile checked={useLink} onSelect={() => chooseLink(true)} title="Your own booking link" detail="Calendly, Cal.com or similar, in place of the form." />
                </div>
                {useLink ? (
                  <Field label="Booking link" id="pf-booking">
                    <Input id="pf-booking" type="url" value={b.booking_url} onChange={(e) => edit({ booking_url: e.target.value })} placeholder="https://calendly.com/…" autoFocus={linkTouched} />
                  </Field>
                ) : null}
                {useLink ? (
                  <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs/[1.5] text-muted-foreground">
                    Your main button reads <span className="font-medium text-foreground">Book a call</span> and opens {b.booking_url.trim() ? <span className="font-medium text-foreground">{linkHost(b.booking_url)}</span> : "your link"} in a new tab, instead of your enquiry form.{form ? <> The form stays, as a small “or send a message” link under the button.</> : null}
                  </p>
                ) : !form ? (
                  <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs/[1.5] text-muted-foreground">
                    You don&apos;t have an enquiry form published, so your profile has no main button. <Link href="/profile?tab=form" className="font-medium text-foreground underline underline-offset-2">Set up your form</Link>, or add a booking link.
                  </p>
                ) : null}
              </Card>

              {/* Socials: icons on the profile, not rows */}
              <Card title="Socials">
                <p className="-mt-1 text-xs text-muted-foreground">Shown as icons under your bio. Leave any you don’t use empty. Give WhatsApp with your country code.</p>
                <SocialField id="sc-instagram" label="Instagram" icon={<InstagramIcon />} value={b.socials.instagram} onChange={(v) => edit({ socials: { ...b.socials, instagram: v } })} placeholder="@yourname" />
                <SocialField id="sc-youtube" label="YouTube" icon={<YouTubeIcon />} value={b.socials.youtube} onChange={(v) => edit({ socials: { ...b.socials, youtube: v } })} placeholder="@yourchannel or youtube.com/…" />
                <SocialField id="sc-email" label="Email" icon={<Mail />} type="email" value={b.socials.email} onChange={(v) => edit({ socials: { ...b.socials, email: v } })} placeholder="you@example.com" />
                <SocialField id="sc-phone" label="Phone" icon={<Phone />} type="tel" value={b.socials.phone} onChange={(v) => edit({ socials: { ...b.socials, phone: v } })} placeholder="+44 7700 900123" />
                <SocialField id="sc-whatsapp" label="WhatsApp" icon={<WhatsAppIcon />} type="tel" value={b.socials.whatsapp} onChange={(v) => edit({ socials: { ...b.socials, whatsapp: v } })} placeholder="+44 7700 900123" />
              </Card>

              {/* Links, Linktree-style */}
              <Card title="Links">
                <Button className="w-full rounded-full" disabled={b.links.length >= 8} onClick={() => edit({ links: [...b.links, { label: "", url: "" }] })}><Plus /> Add link</Button>
                {b.links.map((l, i) => (
                  <div key={i} className="flex items-start gap-2 rounded-lg border border-hairline p-3">
                    <div className="grid min-w-0 flex-1 gap-3">
                      <Field label="Title" id={`ln-title-${i}`}><Input id={`ln-title-${i}`} value={l.label} onChange={(e) => edit({ links: b.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} placeholder="Instagram" maxLength={40} /></Field>
                      <Field label="URL" id={`ln-url-${i}`}><Input id={`ln-url-${i}`} type="url" value={l.url} onChange={(e) => edit({ links: b.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} placeholder="https://instagram.com/…" /></Field>
                    </div>
                    <Button size="icon" variant="ghost" className="mt-5 size-8 text-muted-foreground" aria-label="Remove link" onClick={() => edit({ links: b.links.filter((_, j) => j !== i) })}><Trash2 /></Button>
                  </div>
                ))}
              </Card>

              <div className="rounded-xl border border-hairline p-4 @container">
                <QualificationsEditor list={quals} onChange={editQuals} dirty={dirty} requesting={requesting} onRequest={ask} />
              </div>

              <IdentityCheckCard identity={identity} nameChanged={b.name.trim() !== saved.b.name.trim()} />
            </>
          ) : (
            <Card title="Design">
              <p className="-mt-1 text-sm text-muted-foreground">Used on your profile and every page you send clients.</p>
              <BrandingEditor theme={theme} onChange={editTheme} />
              <div className="mt-2 grid gap-4 border-t border-hairline pt-4">
                <OwnDomainRow domain={domain} plan={plan} onOpen={openDomain} />
                <PoweredBy shown={theme.powered_by} plan={plan} onChange={(v) => editTheme({ powered_by: v })} />
              </div>
            </Card>
          )}

          {dirty ? (
            <div className="sticky bottom-3 z-10 flex items-center gap-2 rounded-xl border border-hairline bg-background p-2 pl-4 shadow-card">
              <span className="flex-1 text-sm text-muted-foreground">{saving ? "Saving…" : "Unsaved changes"}</span>
              <Button variant="ghost" onClick={discard} disabled={saving}>Discard</Button>
              <Button onClick={save} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : null} Save</Button>
            </div>
          ) : null}
        </div>

        {/* The phone preview: beside the editor when there's room… */}
        <div ref={stickyRef} className="sticky hidden @3xl:block" style={{ top: stickyTop }}>{panel(phone)}</div>
      </div>

      {/* …otherwise behind a Preview button */}
      <Sheet>
        <SheetTrigger asChild>
          <Button className={cn("fixed left-1/2 z-20 -translate-x-1/2 rounded-full shadow-card @3xl:hidden", dirty ? "bottom-20 max-md:bottom-36" : "bottom-5 max-md:bottom-20")}><Eye /> Preview <span className={cn("size-1.5 rounded-full", published ? "bg-emerald-400" : "bg-white/40")} /> <span className="font-normal opacity-80">{published ? "Live" : "Hidden"}</span></Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="h-[92dvh] rounded-t-2xl bg-muted p-4 pt-10">
          <SheetTitle className="sr-only">Preview</SheetTitle>
          {panel(phone, "min-h-0 flex-1")}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-3 rounded-xl border border-hairline p-4 @container">
      <div className="-my-1 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function SocialField({ id, label, icon, value, onChange, placeholder, type = "text" }: {
  id: string; label: string; icon: React.ReactNode; value: string; onChange: (v: string) => void; placeholder: string; type?: string
}) {
  return (
    <Field label={label} id={id}>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-2.5 grid place-items-center text-muted-foreground [&_svg]:size-4">{icon}</span>
        <Input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-8" autoComplete="off" />
      </div>
    </Field>
  )
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

/** "calendly.com/dan" from a link, for saying where the button goes. */
function linkHost(url: string) {
  try {
    const u = new URL(url.trim())
    return (u.hostname.replace(/^www\./, "") + u.pathname).replace(/\/$/, "")
  } catch {
    return "your link"
  }
}

/** One of two choices, as a card with a radio dot. */
function ChoiceTile({ checked, onSelect, title, detail }: { checked: boolean; onSelect: () => void; title: string; detail: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors",
        checked ? "border-foreground/70 bg-muted/40 ring-1 ring-foreground/70" : "hover:bg-muted/40",
      )}
    >
      <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border", checked ? "border-foreground" : "border-muted-foreground/50")}>
        {checked ? <span className="size-2 rounded-full bg-foreground" /> : null}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span>
      </span>
    </button>
  )
}
