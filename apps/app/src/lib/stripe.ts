import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"

/** The payment page loads the matching Stripe.js (js.stripe.com/endive): change them together. */
const STRIPE_VERSION = "2026-12-16.endive"

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY)

function encode(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}[${k}]` : k
    if (v === undefined || v === null) return []
    if (Array.isArray(v)) return v.flatMap((x, i) => (typeof x === "object" ? encode(x as Record<string, unknown>, `${key}[${i}]`) : [`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(x))}`]))
    if (typeof v === "object") return encode(v as Record<string, unknown>, key)
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`]
  })
}

/** A thin Stripe API client: form-encoded requests, optionally on a coach's connected account. */
export async function stripe<T = Record<string, unknown>>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  params: Record<string, unknown> = {},
  account?: string,
  /** Sending the same key again gets the first answer back, rather than doing it twice. */
  idempotencyKey?: string,
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error("Stripe isn't set up yet.")
  const body = encode(params).join("&")
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === "GET" && body ? `?${body}` : ""}`, {
    method,
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/x-www-form-urlencoded",
      "stripe-version": STRIPE_VERSION,
      ...(account ? { "stripe-account": account } : {}),
      ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
    },
    body: method === "POST" ? body : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const json = (await res.json()) as T & { error?: { message?: string } }
  if (!res.ok) throw new Error(json.error?.message ?? `Stripe error ${res.status}`)
  return json
}

/** Checks a webhook's Stripe-Signature header (v1 scheme, 5 minute tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string) {
  if (!header) return false
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")
  return header.split(",").filter((p) => p.startsWith("v1=")).some((p) => {
    const sig = Buffer.from(p.slice(3), "hex")
    const exp = Buffer.from(expected, "hex")
    return sig.length === exp.length && timingSafeEqual(sig, exp)
  })
}
