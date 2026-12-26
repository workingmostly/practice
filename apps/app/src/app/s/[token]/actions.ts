"use server"

import { createClient as createSupabase } from "@supabase/supabase-js"
import { z } from "zod"
import { env } from "@/lib/env"
import type { Notice } from "@/lib/notifications"
import { tell } from "@/lib/notify"
import { normaliseTheme } from "@/lib/profile-theme"
import { isSignature } from "@/lib/signature"
import type { Database } from "@/lib/supabase/types"
import type { SharedWaiver } from "@/lib/waivers"

type Result = { data?: SharedWaiver; error?: string }

const Token = z.uuid()
const BROKEN = "This link isn't working any more. Ask your coach for a new one."
const Signing = z.object({
  version: z.number().int(),
  signer: z.string().trim().min(2, "Type your full name to sign.").max(120),
  signedAs: z.enum(["self", "guardian"]),
  // Null: they'd rather talk about their health than write it down.
  answers: z.record(z.string().max(60), z.object({ yes: z.boolean(), detail: z.string().max(1000) })).nullable(),
  consent: z.boolean(),
  emergencyName: z.string().max(120),
  emergencyPhone: z.string().max(40),
  signature: z.string().refine(isSignature, "Couldn't read your drawn signature. Clear it and try again.").nullable(),
})

const db = () => createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })

/** Says that it happened, never what they answered. */
const tellCoach = (token: string, say: (name: string) => Pick<Notice, "title" | "body">) => tell(async (admin) => {
  const { data: c } = await admin.from("clients").select("id, name, workspace_id").eq("waiver_token", token).maybeSingle()
  return c && { wsId: c.workspace_id, kind: "waiver", key: `waiver:${crypto.randomUUID()}`, ...say(c.name), path: `/clients?client=${c.id}`, phone: `clients/${c.id}` }
})

export async function getWaiver(token: string): Promise<Result> {
  if (!Token.safeParse(token).success) return {}
  const { data, error } = await db().rpc("get_shared_waiver", { p_token: token })
  if (error) return { error: "Couldn't load your waiver. Check your connection and try again." }
  if (!data) return {}
  const waiver = data as unknown as SharedWaiver
  return { data: { ...waiver, theme: normaliseTheme(waiver.theme) } }
}

/** `changed`: the coach edited the wording while they were reading, so here's the new one to read before signing. */
export async function signWaiver(token: string, input: z.input<typeof Signing>): Promise<Result & { changed?: boolean }> {
  const parsed = Signing.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  if (!Token.safeParse(token).success) return { error: BROKEN }
  const s = parsed.data
  const { error } = await db().rpc("sign_shared_waiver", {
    p_token: token, p_version: s.version, p_signer: s.signer, p_signed_as: s.signedAs, p_answers: s.answers, p_consent: s.consent,
    p_emergency_name: s.emergencyName, p_emergency_phone: s.emergencyPhone,
    ...(s.signature ? { p_signature: s.signature } : {}),
  })
  if (error?.message.includes("wording changed")) {
    return { ...(await getWaiver(token)), changed: true, error: "Your coach has just updated this. Please read it again before you sign." }
  }
  // The coach has just asked for drawn signatures, so show them somewhere to draw.
  if (error?.message.includes("signature needed")) return { ...(await getWaiver(token)), error: "Draw your signature to sign." }
  if (error) {
    return {
      error: error.message.includes("not found") ? BROKEN
        : error.message.includes("too many") ? "You've signed this a lot today. Try again tomorrow."
        : error.message.includes("question missed") ? "Please answer every health question."
        : error.message.includes("consent needed") ? "Please tick the box about your health information."
        : "Couldn't sign that. Please try again.",
    }
  }
  tellCoach(token, (name) => ({ title: `${name} signed your waiver`, body: "See what they agreed to, and anything to talk through first." }))
  return getWaiver(token)
}

/** Deletes the health answers they've given. The database tells the coach. */
export async function withdrawConsent(token: string): Promise<Result> {
  if (!Token.safeParse(token).success) return { error: BROKEN }
  const { data, error } = await db().rpc("withdraw_shared_waiver", { p_token: token })
  if (error) return { error: "Couldn't do that. Please try again." }
  if (data) tellCoach(token, (name) => ({ title: `${name} withdrew their health answers`, body: "Their answers are deleted. Talk to them before you train them again." }))
  return getWaiver(token)
}
