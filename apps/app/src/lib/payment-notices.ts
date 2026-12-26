import "server-only"
import { formatMoney } from "@/lib/format"
import type { createServiceClient } from "@/lib/supabase/server"

/** What to tell a coach about one of their clients' payments. The same change is only ever told once. */
export async function paymentNotice(db: ReturnType<typeof createServiceClient>, invoiceId: string, what: "paid" | "failed" | "sent") {
  const { data: i } = await db.from("invoices").select("workspace_id, description, amount_pence, currency, clients(name)").eq("id", invoiceId).maybeSingle()
  if (!i) return null
  const who = i.clients?.name ?? "A client", amount = formatMoney(i.amount_pence, i.currency)
  return {
    wsId: i.workspace_id, kind: "payment" as const, key: `payment:${what}:${invoiceId}`, path: "/billing", phone: `payments/${invoiceId}`,
    title: what === "paid" ? `${who} paid ${amount}` : what === "failed" ? `${who}’s payment of ${amount} failed` : `${who} says they’ve sent ${amount}`,
    body: what === "sent" ? `${i.description}. Check your bank, then mark it paid.` : what === "failed" ? `${i.description}. They may need to use another card.` : i.description,
  }
}
