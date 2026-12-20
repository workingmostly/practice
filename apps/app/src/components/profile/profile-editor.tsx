"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Check, Copy, Eye, Globe, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { requestVerification, saveProfile, saveQualifications, saveServices, setHandle, setPublished, uploadImage, type ServiceInput } from "@/app/(app)/profile/actions"
import type { IdentityCheck, SavedQualification } from "@/lib/data/profile"
import { PROFILE_DOMAINS, PROFILE_HOST, type PublicProfile } from "@/lib/profile"
import type { ProfileTheme } from "@/lib/profile-theme"
import { cn } from "@/lib/utils"
import { BrandingEditor } from "./branding-editor"
import { IdentityCheckCard } from "./identity-check"
import { LocationPicker } from "./location-picker"
import { QualificationsEditor, stillVerified, toDraft, type QualificationDraft } from "./qualifications-editor"
import { PublicProfileView } from "./public-profile"

type Basics = {
  name: string; headline: string; bio: string; location: string; online: boolean; specialisms: string[]
  links: { label: string; url: string }[]; booking_url: string; logo_url: string
}

export function ProfileEditor({
  handle: initialHandle, currency, published: initialPublished, basics: initialBasics, services: initialServices, form,
  theme: initialTheme, qualifications: initialQualifications, identity,
}: {
  handle: string
  currency: string
  published: boolean
  basics: Basics
  services: (ServiceInput & { id: string })[]
  form: PublicProfile["form"]
  theme: ProfileTheme
  qualifications: SavedQualification[]
  identity: IdentityCheck
}) {
  const [b, setB] = useState(initialBasics)
  const [services, setServices] = useState<ServiceInput[]>(initialServices)
  const [published, setPub] = useState(initialPublished)
  const [dirty, setDirty] = useState(false)
  const [tag, setTag] = useState("")
  const [saving, startSave] = useTransition()
  const [publishing, setPublishing] = useState(false)
  const [uploading, startUpload] = useTransition()
  const [theme, setTheme] = useState(initialTheme)
  const [quals, setQuals] = useState<QualificationDraft[]>(() => initialQualifications.map(toDraft))
  const [requesting, setRequesting] = useState<string | null>(null)
  const [tab, setTab] = useState<"content" | "design">("content")
  const [copied, setCopied] = useState(false)
  const [handle, setHandle_] = useState(initialHandle)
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
  // Prices are uncontrolled inputs; bumping this remounts them after Discard.
  const [serviceKey, setServiceKey] = useState(0)
  // The last saved state, for Discard.
  const [saved, setSaved] = useState(() => ({ b: initialBasics, services: initialServices as ServiceInput[], theme: initialTheme, quals: initialQualifications.map(toDraft) }))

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
  const editService = (i: number, patch: Partial<ServiceInput>) => { setServices((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true) }
  const opt = (s: string) => (s.trim() ? s.trim() : null)

  const save = () => startSave(async () => {
    const res = await saveProfile({
      name: b.name, headline: opt(b.headline), bio: opt(b.bio), location: opt(b.location), offers_online: b.online, specialisms: b.specialisms,
      links: b.links.filter((l) => l.label.trim() || l.url.trim()), booking_url: opt(b.booking_url), logo_url: opt(b.logo_url),
      profile_accent: theme.accent, profile_background: theme.background, profile_button_shape: theme.button_shape,
      profile_button_fill: theme.button_fill, profile_font: theme.font,
    })
    if (res.error) return void toast.error(res.error)
    const res2 = await saveServices(services)
    if (res2.error) return void toast.error(res2.error)
    const res3 = await saveQualifications(quals.filter((q) => q.title.trim() || q.awarding_body.trim()).map((q) => ({
      id: q.id, title: q.title, awarding_body: q.awarding_body, year: q.year ? Number(q.year) : null,
      certificate_number: opt(q.certificate_number), register_url: opt(q.register_url), certificate_path: q.certificate_path, published: q.published,
    })))
    if (res3.error) return void toast.error(res3.error)
    const savedQuals = res3.list!.map(toDraft)
    setQuals(savedQuals)
    setSaved({ b, services, theme, quals: savedQuals })
    setDirty(false)
    toast.success("Profile saved")
  })

  const preview: PublicProfile = {
    name: b.name || "Your name", handle, logo_url: b.logo_url || null, headline: b.headline || null, bio: b.bio || null,
    location: b.location || null, online: b.online, specialisms: b.specialisms, links: b.links.filter((l) => l.label && l.url),
    booking_url: b.booking_url || null, currency, theme,
    // The tick is for the name we checked: an unsaved new name previews without it.
    verified_at: identity.status === "verified" && b.name.trim() === saved.b.name.trim() ? identity.reviewedAt : null,
    qualifications: quals.filter((q) => q.published && q.title.trim()).map((q) => {
      const verified = stillVerified(q)
      return {
        title: q.title, awarding_body: q.awarding_body, year: q.year ? Number(q.year) : null, register_url: q.register_url.trim() || null,
        verified, verified_method: verified ? (q.verified_method as "register" | "certificate") : null, verified_at: verified ? q.reviewed_at : null,
      }
    }),
    services: services.filter((s) => s.published && s.name).map((s) => ({ name: s.name, description: s.description ?? null, price_pence: s.price_pence, billing_interval: s.billing_interval ?? "month" })),
    form,
  }

  const discard = () => {
    setB(saved.b); setServices(saved.services); setTheme(saved.theme); setQuals(saved.quals)
    setServiceKey((k) => k + 1); setDirty(false)
  }
  const url = `${PROFILE_HOST}/${handle}`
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
    <div className={cn("mx-auto flex w-full max-w-[320px] flex-col gap-3", className)}>
      <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border bg-background px-3.5 py-3 shadow-[0_1px_2px_rgba(17,17,17,.04)] transition-colors", published ? "border-emerald-500/30 bg-emerald-50/60" : "border-hairline")}>
        <span className="relative flex size-2.5 shrink-0">
          {published ? <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60" /> : null}
          <span className={cn("relative size-2.5 rounded-full", published ? "bg-emerald-500" : "bg-muted-foreground/40")} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-medium">{published ? "Your profile is live" : "Your profile is hidden"}</span>
          <span className="block text-xs text-muted-foreground">{published ? "Anyone with your link can see it." : "Only you can see it. Switch on to publish."}</span>
        </span>
        <Switch checked={published} onCheckedChange={publish} aria-label="Published" />
      </label>
      <h2 className="mt-2 px-1 text-sm font-medium">Preview</h2>
      <div className="-mt-1 min-h-0 flex-1">{phone}</div>
    </div>
  )
  // The phone's address bar, as on the website: copy straight from it, or open it to change the address.
  const bar = (
    <div className="flex shrink-0 items-center justify-center border-b border-[#ece9e3] bg-[#faf9f7] px-3 py-[9px] text-xs/[1.55] text-[#6f6b65]">
      <Popover open={addressOpen} onOpenChange={openAddress}>
        <PopoverAnchor asChild>
          {/* One row, one rhythm: 14px icons, 6px apart. The address and the copy icon copy; the pencil edits it. */}
          <div ref={addressRef} className="flex min-w-0 items-center gap-1.5">
            <button type="button" className="flex min-w-0 items-center gap-1.5 hover:text-[#1f1e1c]" title="Copy your profile link" onClick={copy}>
              <img src="/icon.svg" alt="" className="size-3.5 shrink-0" />
              <span className="truncate">{url}</span>
            </button>
            <span className="-mx-[3px] flex shrink-0 items-center">
              <button type="button" className="-my-[3px] grid size-5 place-items-center rounded hover:bg-[#eeebe6] hover:text-[#1f1e1c]" aria-label="Copy your profile link" onClick={copy}>
                {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              </button>
              <button type="button" className="-my-[3px] grid size-5 place-items-center rounded hover:bg-[#eeebe6] hover:text-[#1f1e1c]" aria-label="Change your address" aria-expanded={addressOpen} onClick={() => openAddress(!addressOpen)}>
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
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setAddressOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={changingHandle || newHandle.trim() === handle}>{changingHandle ? <Loader2 className="animate-spin" /> : null} Save address</Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  )
  const phone = <PhonePreview bar={bar}><PublicProfileView p={preview} preview /></PhonePreview>

  return (
    <div className="@container">
      <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 @3xl:grid-cols-[minmax(0,1fr)_320px] @5xl:gap-14">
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
                    <p className="text-xs text-amber-700">Saving a new name removes your Verified tick until Practice checks again.</p>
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
                  <Switch checked={b.online} onCheckedChange={(v) => edit({ online: v })} aria-label="I coach online" />
                </label>
                <Field label="Bio" id="pf-bio"><Textarea id="pf-bio" value={b.bio} onChange={(e) => edit({ bio: e.target.value })} maxLength={4000} className="min-h-24" placeholder="Who you help, how you coach, your background…" /></Field>
                <Field label="Tags" id="pf-tag">
                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input px-1.5 py-1 focus-within:border-ring">
                  {b.specialisms.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-md border border-hairline py-0.5 pr-1 pl-2 text-xs font-medium">
                      {t}
                      <button aria-label={`Remove ${t}`} onClick={() => edit({ specialisms: b.specialisms.filter((x) => x !== t) })} className="rounded p-0.5 hover:bg-muted"><X className="size-3" /></button>
                    </span>
                  ))}
                  <input
                    id="pf-tag"
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === ",") && tag.trim()) {
                        e.preventDefault()
                        if (!b.specialisms.includes(tag.trim()) && b.specialisms.length < 12) edit({ specialisms: [...b.specialisms, tag.trim().slice(0, 40)] })
                        setTag("")
                      }
                    }}
                    placeholder={b.specialisms.length ? "Add another" : "In person, strength, nutrition…"}
                    className="h-7 min-w-32 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
                  />
                </div>
                <p className="text-xs text-muted-foreground">Press Enter after each one.</p>
                </Field>
              </Card>

              {/* Services and the main button */}
              <Card title="Services" action={<Button size="sm" variant="ghost" onClick={() => { setServices((x) => [...x, { name: "", description: null, price_pence: 0, billing_interval: "month", published: true }]); setDirty(true) }}><Plus /> Add</Button>}>
                <div key={serviceKey} className="grid gap-2">
                  {services.map((sv, i) => (
                    <div key={sv.id ?? `new-${i}`} className="grid gap-3 rounded-lg border border-hairline p-3">
                      <Field label="Name" id={`sv-name-${i}`}><Input id={`sv-name-${i}`} value={sv.name} onChange={(e) => editService(i, { name: e.target.value })} placeholder="Online coaching" maxLength={120} /></Field>
                      <Field label="What's included" id={`sv-desc-${i}`}><Input id={`sv-desc-${i}`} value={sv.description ?? ""} onChange={(e) => editService(i, { description: e.target.value || null })} placeholder="Program, check-ins, chat" maxLength={500} /></Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Price" id={`sv-price-${i}`}>
                          <div className="relative">
                            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">{currency === "GBP" ? "£" : currency === "EUR" ? "€" : "$"}</span>
                            <Input
                              id={`sv-price-${i}`}
                              inputMode="decimal"
                              className="pl-7"
                              defaultValue={sv.price_pence ? (sv.price_pence / 100).toString() : ""}
                              onChange={(e) => editService(i, { price_pence: Math.round((Number.parseFloat(e.target.value) || 0) * 100) })}
                              placeholder="150"
                            />
                          </div>
                        </Field>
                        <Field label="Billed" id={`sv-billed-${i}`}>
                        <NativeSelect id={`sv-billed-${i}`} value={sv.billing_interval ?? "month"} onChange={(e) => editService(i, { billing_interval: e.target.value as ServiceInput["billing_interval"] })}>
                          <option value="month">per month</option>
                          <option value="four_weeks">per 4 weeks</option>
                          <option value="week">per week</option>
                          <option value="one_off">one-off</option>
                        </NativeSelect>
                        </Field>
                      </div>
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Switch checked={sv.published ?? true} onCheckedChange={(v) => editService(i, { published: v })} /> Show on profile
                        </label>
                        <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => { setServices((x) => x.filter((_, j) => j !== i)); setDirty(true) }}><Trash2 /> Remove</Button>
                      </div>
                    </div>
                  ))}
                  {!services.length ? <p className="text-sm text-muted-foreground">What you offer and what it costs. Prices are also used for payment links in Billing.</p> : null}
                </div>
                <div className="grid gap-1.5 border-t border-hairline pt-3">
                  <Label htmlFor="pf-booking">Booking link</Label>
                  <Input id="pf-booking" type="url" value={b.booking_url} onChange={(e) => edit({ booking_url: e.target.value })} placeholder="https://calendly.com/…" />
                  <p className="text-xs text-muted-foreground">Your main button books a call here. Without one, it opens your enquiry form.</p>
                </div>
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
              <BrandingEditor theme={theme} onChange={editTheme} />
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
          <Button className={cn("fixed left-1/2 z-20 -translate-x-1/2 rounded-full shadow-card @3xl:hidden", dirty ? "bottom-20" : "bottom-5")}><Eye /> Preview <span className={cn("size-1.5 rounded-full", published ? "bg-emerald-400" : "bg-white/40")} /> <span className="font-normal opacity-80">{published ? "Live" : "Hidden"}</span></Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="h-[92dvh] rounded-t-2xl bg-muted p-4 pt-10">
          <SheetTitle className="sr-only">Preview</SheetTitle>
          {panel(phone, "min-h-0 flex-1")}
        </SheetContent>
      </Sheet>
    </div>
  )
}

/** The website's profile mockup (apps/site, `.profile`): a phone-sized window with its address bar on top. */
function PhonePreview({ bar, children }: { bar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex h-full max-h-[calc(100dvh-17rem)] w-full max-w-[320px] flex-col overflow-hidden rounded-2xl border border-[#e2ded7] bg-white shadow-[0_1px_3px_rgba(17,17,17,.05),0_30px_70px_-28px_rgba(17,17,17,.28)]">
      {bar}
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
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

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}
