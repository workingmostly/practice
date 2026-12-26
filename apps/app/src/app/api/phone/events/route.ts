import { bodyOf, forPhone } from "@/lib/phone"
import { savePhoneEvent } from "@/lib/phone-events"

export const POST = forPhone(async (req) => savePhoneEvent(await bodyOf(req)))
