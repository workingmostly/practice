import { addClient } from "@/app/(app)/clients/actions"
import { listClients } from "@/lib/data/clients"
import { bodyOf, check, forPhone, nextSeat, PhoneError, toForm } from "@/lib/phone"

export const GET = forPhone(async () => {
  const [clients, seat] = await Promise.all([listClients(), nextSeat()])
  if (!clients) throw new PhoneError(503, "Couldn’t load your clients. Please try again.")
  return {
    clients: clients.map((c) => ({
      id: c.id, name: c.name, avatarUrl: c.avatarUrl, status: c.status,
      program: c.program?.name ?? null, programId: c.program?.id ?? null, nutrition: c.nutrition?.name ?? null, next: c.nextSession?.label ?? null, review: c.waiver === "review",
    })),
    seat,
  }
})

export const POST = forPhone(async (req) => {
  const b = await bodyOf(req)
  const { id } = check(await addClient(null, toForm({ name: b.name, email: b.email, phone: b.phone, preferred_contact: b.preferredContact, contact_handle: b.handle, status: b.status ?? "active" })))
  return { id }
})
