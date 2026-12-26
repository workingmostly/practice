import { requestIdentityCheck, withdrawIdentityCheck } from "@/app/(app)/profile/actions"
import { bodyOf, check, forPhone } from "@/lib/phone"

/** Asks us to check the practice is real and theirs, for the tick by its name. */
export const POST = forPhone(async (req) => {
  const { evidence } = await bodyOf(req)
  check(await requestIdentityCheck(typeof evidence === "string" ? evidence : ""))
})

/** Takes back a request nobody's looked at yet. */
export const DELETE = forPhone(async () => { check(await withdrawIdentityCheck()) })
