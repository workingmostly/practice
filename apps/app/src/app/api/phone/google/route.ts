import { revalidatePath } from "next/cache"
import { disconnect } from "@/app/(app)/settings/actions"
import { getScope } from "@/lib/dal"
import { googleAuthUrl, googleConfigured } from "@/lib/google"
import { connectGoogle } from "@/lib/google-calendar"
import { bodyOf, forPhone, PhoneError, unknownChange } from "@/lib/phone"
import { googleStanding } from "@/lib/phone-google"
import { APP_STATE } from "@/lib/phone-link"

// Long enough for the first sync of a busy calendar.
export const maxDuration = 60

async function ownerOnly() {
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") throw new PhoneError(403, "Only the practice owner can change this.")
  return wsId
}

/** Google Calendar, as on Settings → Connections. */
export const GET = forPhone(googleStanding)

/** Where to send them to connect it. `state` is made up by the app, which checks it's the one that comes back. */
export const POST = forPhone(async (req) => {
  await ownerOnly()
  const { state } = await bodyOf(req)
  if (typeof state !== "string" || !/^[\w-]{20,100}$/.test(state)) throw unknownChange()
  if (!googleConfigured()) throw new PhoneError(503, "Connecting Google isn’t available just now. Please try again later.")
  return { url: googleAuthUrl(APP_STATE + state) }
})

/** Finishes connecting, with the code Google gave them. It's joined to whoever's signed in to the app, not to an address anyone could be sent. */
export const PUT = forPhone(async (req) => {
  const wsId = await ownerOnly()
  const { code } = await bodyOf(req)
  if (typeof code !== "string" || !code) throw unknownChange()
  const result = await connectGoogle(wsId, code)
  if (result === "calendar") throw new PhoneError(422, "Practice needs access to your calendar. Connect again and leave the calendar box ticked.")
  if (result === "failed") throw new PhoneError(422, "Couldn’t connect Google. Please try again.")
  revalidatePath("/", "layout")
  return googleStanding()
})

export const DELETE = forPhone(async () => {
  await ownerOnly()
  await disconnect("google")
})
