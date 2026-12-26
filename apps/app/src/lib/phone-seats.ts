import "server-only"
import { getPlan } from "@/lib/data/plan"
import { PhoneError, unknownChange } from "@/lib/phone"
import { planCost, reservedFor, roomLimits } from "@/lib/plan"

/**
 * The seats a coach has said yes to in the app. It sends how many they want in all, not how many more, so sending it
 * twice can't add them twice, and the monthly price it showed them, so nobody pays one they haven't seen.
 */
export async function agreedSeats({ room, cost }: Record<string, unknown>) {
  const plan = await getPlan()
  if (!plan.owner) throw new PhoneError(403, "Only the owner can change the subscription.")
  if (typeof room !== "number" || !Number.isInteger(room)) throw unknownChange()
  const { least, most } = roomLimits(plan), reserved = reservedFor(room, plan)
  if (plan.unlimited || plan.endsOn || room < least || room > most || planCost(plan.active, reserved, plan.free) !== cost) {
    throw new PhoneError(409, "Your clients or seats have changed since you opened this. Go back and check the price.")
  }
  return { plan, reserved }
}
