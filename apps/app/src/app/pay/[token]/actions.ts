"use server"

import { z } from "zod"
import { startCard, type CardStart } from "@/lib/checkout"
import { paymentNotice } from "@/lib/payment-notices"
import { tell } from "@/lib/notify"
import { publicSupabase } from "@/lib/supabase/public"

const Token = z.uuid()

/** The card form for a payment page, or what's become of the payment. The link itself is the permission. */
export async function openCard(token: string): Promise<CardStart> {
  return Token.safeParse(token).success ? startCard(token) : { state: "closed" }
}

/** The client says they've sent the bank transfer: shown to the coach, who checks and marks it paid. */
export async function sentTransfer(token: string): Promise<{ error?: string }> {
  if (!Token.safeParse(token).success) return { error: "That didn't work. Please try again." }
  const { error } = await publicSupabase().rpc("mark_transfer_sent", { p_token: token })
  if (error) return { error: "That didn't work. Please try again." }
  tell(async (db) => {
    const { data } = await db.from("invoices").select("id").eq("pay_token", token).maybeSingle()
    return data && paymentNotice(db, data.id, "sent")
  })
  return {}
}
