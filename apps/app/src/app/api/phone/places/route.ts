import { getWorkspace } from "@/lib/dal"
import { forPhone } from "@/lib/phone"
import { findPlaces } from "@/lib/places"

/** Towns and cities, for a coach's location. */
export const GET = forPhone(async (req) => ({ places: await findPlaces(new URL(req.url).searchParams.get("q"), (await getWorkspace()).currency) }))
