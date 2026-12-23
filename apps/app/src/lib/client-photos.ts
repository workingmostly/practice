import "server-only"
import { createHash } from "node:crypto"
import type { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { createServiceClient } from "@/lib/supabase/server"

const BUCKET = "public-images"
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }
const MAX_BYTES = 2 * 1024 * 1024 // the bucket's own limit

type Supabase = Awaited<ReturnType<typeof getScope>>["supabase"]

/** Saves a client's photo under a name nobody could guess, and returns its address. */
export async function storeClientPhoto(supabase: Supabase, wsId: string, file: File): Promise<string | null> {
  if (!EXT[file.type] || !file.size || file.size > MAX_BYTES) return null
  const path = `${wsId}/client-${crypto.randomUUID()}.${EXT[file.type]}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" })
  return error ? null : supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/** Deletes a photo that's been replaced, or whose client has gone. Only ever one of this practice's client photos. */
export async function deleteClientPhoto(wsId: string, url: string | null | undefined) {
  const base = `${env.supabaseUrl}/storage/v1/object/public/${BUCKET}/`
  if (!url?.startsWith(`${base}${wsId}/client-`) || !env.supabaseSecretKey) return
  const { error } = await createServiceClient().storage.from(BUCKET).remove([url.slice(base.length)])
  if (error) console.error("deleteClientPhoto", error.message)
}

export const gravatarUrl = (email: string) =>
  `https://gravatar.com/avatar/${createHash("sha256").update(email.trim().toLowerCase()).digest("hex")}?s=512&d=404&r=g`

/** The photo someone has put on Gravatar for this email. Gravatar is sent a scrambled form of it, never the email itself. */
export async function findGravatar(email: string): Promise<{ photo?: string; error?: "none" | "failed" }> {
  try {
    const res = await fetch(gravatarUrl(email), { signal: AbortSignal.timeout(5000), cache: "no-store" })
    if (res.status === 404) return { error: "none" }
    const type = res.headers.get("content-type")?.split(";")[0] ?? ""
    if (!res.ok || !EXT[type]) return { error: "failed" }
    const bytes = Buffer.from(await res.arrayBuffer())
    if (bytes.length > MAX_BYTES) return { error: "failed" }
    return { photo: `data:${type};base64,${bytes.toString("base64")}` }
  } catch {
    return { error: "failed" }
  }
}
