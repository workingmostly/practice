import { revalidatePath } from "next/cache"
import { getScope, getUser } from "@/lib/dal"
import { bodyOf, forPhone, PhoneError, unknownChange } from "@/lib/phone"
import { newCard, keepCard } from "@/lib/practice-billing"

async function owner() {
  const { workspace } = await getScope()
  if (workspace.role !== "owner") throw new PhoneError(403, "Only the owner can change the card.")
  return workspace
}

/** What the app needs to save a card typed into it. */
export const POST = forPhone(async () => {
  const [workspace, user] = await Promise.all([owner(), getUser()])
  return newCard(workspace, user.email)
})

/** Pays their bills with the card they've just saved. `saved` is what Stripe called it. */
export const PUT = forPhone(async (req) => {
  const { id } = await owner()
  const { saved } = await bodyOf(req)
  if (typeof saved !== "string" || !/^seti_\w+$/.test(saved)) throw unknownChange()
  if (!(await keepCard(id, saved))) throw new PhoneError(422, "That card wasn’t saved. Please try again.")
  revalidatePath("/", "layout")
})
