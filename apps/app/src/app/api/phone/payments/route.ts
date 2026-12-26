import { createPaymentRequest, type RequestInput } from "@/app/(app)/billing/actions"
import { getPayments, getWaysToPay } from "@/lib/data/payments"
import { messageHref } from "@/lib/clients"
import { bodyOf, check, forPhone } from "@/lib/phone"

export const GET = forPhone(async () => {
  const [p, ways] = await Promise.all([getPayments(), getWaysToPay()])
  return {
    currency: p.currency, paidThisMonth: p.paidThisMonth, outstanding: p.outstanding,
    card: ways.card, bank: ways.bank, clients: p.clients,
    services: ways.services.map((s) => ({ id: s.id, name: s.name, amount: s.price_pence, repeat: s.billing_interval })),
    payments: p.invoices.filter((i) => i.status !== "void").map((i) => ({
      id: i.id, description: i.description, amount: i.amount_pence, currency: i.currency, status: i.status, transferSent: i.transferSent, reference: i.reference,
      when: i.created, due: i.due, dueOn: i.dueOn ?? null, repeats: i.repeats, link: i.link ?? i.url, client: i.client ? { id: i.client.id, name: i.client.name } : null,
      reminder: i.reminder ? { text: i.reminder.text, last: i.reminder.last, send: messageHref(i.reminder.client, i.reminder.subject, i.reminder.text) } : null,
    })),
  }
})

/** Asks a client to pay. Returns the link, and the message to send it with. */
export const POST = forPhone(async (req) => {
  const b = await bodyOf(req)
  const { url, message, send } = check(await createPaymentRequest({
    client_id: b.clientId ?? null, service_id: b.serviceId ?? null, description: b.description, amount_pence: b.amount, due_on: b.due ?? null,
    method: b.method, repeat: b.repeat ?? "one_off",
  } as RequestInput))
  return { url: url ?? null, message: message ?? null, send: send ?? null }
})
