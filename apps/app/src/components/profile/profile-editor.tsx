"use client"

import { useState, useTransition } from "react"
import { ImagePlus, Loader2, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { requestVerification, saveProfile, saveQualifications, saveServices, setPublished, uploadImage, type ServiceInput } from "@/app/(app)/profile/actions"
import type { SavedQualification } from "@/lib/data/profile"
import { PROFILE_HOST, type ProfileAddress, type PublicProfile } from "@/lib/profile"
import type { ProfileTheme } from "@/lib/profile-theme"
import { BrandingEditor } from "./branding-editor"
import { ProfileAddresses } from "./profile-addresses"
import { QualificationsEditor, stillVerified, toDraft, type QualificationDraft } from "./qualifications-editor"
import { EditorWithPreview } from "./editor-with-preview"
import { PublicProfileView } from "./public-profile"

type Basics = {
  name: string; headline: string; bio: string; location: string; specialisms: string[]
  links: { label: string; url: string }[]; booking_url: string; logo_url: string
}

export function ProfileEditor({
  handle, currency, published: initialPublished, basics: initialBasics, services: initialServices, form,
  theme: initialTheme, qualifications: initialQualifications, addresses,
}: {
  handle: string
  currency: string
  published: boolean
  basics: Basics
  services: (ServiceInput & { id: string })[]
  form: PublicProfile["form"]
  theme: ProfileTheme
  qualifications: SavedQualification[]
  addresses: ProfileAddress[]
}) {
  const [b, setB] = useState(initialBasics)
  const [services, setServices] = useState<ServiceInput[]>(initialServices)
  const [published, setPub] = useState(initialPublished)
  const [dirty, setDirty] = useState(false)
  const [tag, setTag] = useState("")
  const [saving, startSave] = useTransition()
  const [publishing, startPublish] = useTransition()
  const [uploading, startUpload] = useTransition()
  const [theme, setTheme] = useState(initialTheme)
  const [quals, setQuals] = useState<QualificationDraft[]>(() => initialQualifications.map(toDraft))
  const [requesting, setRequesting] = useState<string | null>(null)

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
      name: b.name, headline: opt(b.headline), bio: opt(b.bio), location: opt(b.location), specialisms: b.specialisms,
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
    setQuals(res3.list!.map(toDraft))
    setDirty(false)
    toast.success("Profile saved")
  })

  const preview: PublicProfile = {
    name: b.name || "Your name", handle, logo_url: b.logo_url || null, headline: b.headline || null, bio: b.bio || null,
    location: b.location || null, specialisms: b.specialisms, links: b.links.filter((l) => l.label && l.url),
    booking_url: b.booking_url || null, currency, theme,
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

  return (
    <EditorWithPreview
      url={`${PROFILE_HOST}/${handle}`}
      preview={<PublicProfileView p={preview} preview />}
      editor={
      <div className="grid grid-cols-1 content-start gap-8">
        {/* Publish and addresses */}
        <section className="grid grid-cols-1 gap-3 rounded-xl border border-hairline p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{published ? "Your profile is live" : "Your profile is hidden"}</div>
              <p className="text-sm text-muted-foreground">{published ? "Anyone with one of these links can see it." : "Publish it when you’re happy with how it looks."}</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              {publishing ? <Loader2 className="size-4 animate-spin" /> : null}
              <Switch
                checked={published}
                disabled={publishing}
                onCheckedChange={(v) => startPublish(async () => {
                  const res = await setPublished(v)
                  if (res.error) toast.error(res.error)
                  else { setPub(v); toast.success(v ? "Profile published" : "Profile hidden") }
                })}
              />
              Published
            </label>
          </div>
          <ProfileAddresses addresses={addresses} published={published} />
        </section>

        {/* Basics */}
        <section className="grid gap-4">
          <h2 className="text-sm font-semibold">About you</h2>
          <div className="flex items-center gap-4">
            {b.logo_url ? <img src={b.logo_url} alt="" className="size-16 rounded-full object-cover" /> : <div className="size-16 rounded-full bg-muted" />}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm hover:bg-muted">
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {b.logo_url ? "Change photo" : "Add photo or logo"}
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
            {b.logo_url ? <Button size="sm" variant="ghost" onClick={() => edit({ logo_url: "" })}>Remove</Button> : null}
          </div>
          <Field label="Name" id="pf-name"><Input id="pf-name" value={b.name} onChange={(e) => edit({ name: e.target.value })} maxLength={80} /></Field>
          <Field label="Headline" id="pf-headline"><Input id="pf-headline" value={b.headline} onChange={(e) => edit({ headline: e.target.value })} maxLength={140} placeholder="Strength coach for busy parents" /></Field>
          <Field label="Location" id="pf-location"><Input id="pf-location" value={b.location} onChange={(e) => edit({ location: e.target.value })} maxLength={120} placeholder="Bristol and online" /></Field>
          <Field label="Bio" id="pf-bio"><Textarea id="pf-bio" value={b.bio} onChange={(e) => edit({ bio: e.target.value })} maxLength={4000} className="min-h-36" placeholder="Who you help, how you coach, your background…" /></Field>
          <Field label="Specialisms" id="pf-tag">
            <div className="flex flex-wrap gap-1.5">
              {b.specialisms.map((s) => (
                <span key={s} className="inline-flex items-center gap-1 rounded-full border border-hairline py-0.5 pr-1 pl-2.5 text-xs">
                  {s}
                  <button aria-label={`Remove ${s}`} onClick={() => edit({ specialisms: b.specialisms.filter((x) => x !== s) })} className="rounded-full p-0.5 hover:bg-muted"><X className="size-3" /></button>
                </span>
              ))}
            </div>
            <Input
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
              placeholder="Type one and press Enter: strength, running, postnatal…"
            />
          </Field>
        </section>

        {/* Look */}
        <section className="grid gap-4">
          <div>
            <h2 className="text-sm font-semibold">Look</h2>
            <p className="text-sm text-muted-foreground">A few choices, so your page feels like yours.</p>
          </div>
          <BrandingEditor theme={theme} onChange={editTheme} />
        </section>

        {/* Services */}
        <section className="grid gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Services and prices</h2>
            <Button size="sm" variant="outline" onClick={() => { setServices((s) => [...s, { name: "", description: null, price_pence: 0, billing_interval: "month", published: true }]); setDirty(true) }}>
              <Plus /> Add service
            </Button>
          </div>
          {services.length ? services.map((s, i) => (
            <div key={s.id ?? `new-${i}`} className="grid gap-3 rounded-xl border border-hairline p-3">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px_130px_auto]">
                <Input aria-label="Service name" value={s.name} onChange={(e) => editService(i, { name: e.target.value })} placeholder="Online coaching" maxLength={120} />
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">{currency === "GBP" ? "£" : currency === "EUR" ? "€" : "$"}</span>
                  <Input
                    aria-label="Price"
                    inputMode="decimal"
                    className="pl-7"
                    defaultValue={s.price_pence ? (s.price_pence / 100).toString() : ""}
                    onChange={(e) => editService(i, { price_pence: Math.round((Number.parseFloat(e.target.value) || 0) * 100) })}
                    placeholder="150"
                  />
                </div>
                <NativeSelect aria-label="Billed" value={s.billing_interval ?? "month"} onChange={(e) => editService(i, { billing_interval: e.target.value as ServiceInput["billing_interval"] })}>
                  <option value="month">per month</option>
                  <option value="four_weeks">per 4 weeks</option>
                  <option value="week">per week</option>
                  <option value="one_off">one-off</option>
                </NativeSelect>
                <Button size="icon" variant="ghost" aria-label="Remove service" onClick={() => { setServices((x) => x.filter((_, j) => j !== i)); setDirty(true) }}><X /></Button>
              </div>
              <Input aria-label="Description" value={s.description ?? ""} onChange={(e) => editService(i, { description: e.target.value || null })} placeholder="What's included (optional)" maxLength={500} />
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Switch checked={s.published ?? true} onCheckedChange={(v) => editService(i, { published: v })} /> Show on profile
              </label>
            </div>
          )) : <p className="rounded-xl border border-dashed border-hairline px-4 py-5 text-center text-sm text-muted-foreground">Add what you offer. Prices here are also used for payment links in Billing.</p>}
        </section>

        {/* Links */}
        <section className="grid gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Links</h2>
            <Button size="sm" variant="outline" disabled={b.links.length >= 8} onClick={() => edit({ links: [...b.links, { label: "", url: "" }] })}><Plus /> Add link</Button>
          </div>
          <Field label="Booking link" id="pf-booking">
            <Input id="pf-booking" type="url" value={b.booking_url} onChange={(e) => edit({ booking_url: e.target.value })} placeholder="https://calendly.com/…" />
          </Field>
          {b.links.map((l, i) => (
            <div key={i} className="grid grid-cols-[140px_minmax(0,1fr)_auto] gap-2">
              <Input aria-label="Label" value={l.label} onChange={(e) => edit({ links: b.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} placeholder="Instagram" maxLength={40} />
              <Input aria-label="Address" type="url" value={l.url} onChange={(e) => edit({ links: b.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} placeholder="https://instagram.com/…" />
              <Button size="icon" variant="ghost" aria-label="Remove link" onClick={() => edit({ links: b.links.filter((_, j) => j !== i) })}><X /></Button>
            </div>
          ))}
        </section>

        <QualificationsEditor list={quals} onChange={editQuals} dirty={dirty} requesting={requesting} onRequest={ask} />

        <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-xl border border-hairline bg-background p-3 shadow-card">
          <span className="flex-1 text-sm text-muted-foreground">{saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
          <Button onClick={save} disabled={!dirty || saving}>{saving ? <Loader2 className="animate-spin" /> : null} Save profile</Button>
        </div>
      </div>

      }
    />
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
