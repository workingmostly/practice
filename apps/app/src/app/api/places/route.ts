import { cacheLife } from "next/cache"
import { NextResponse, type NextRequest } from "next/server"

/**
 * Place search for a coach's Location, from Photon (OpenStreetMap data, built for search-as-you-type).
 * Towns, cities and areas only: a profile says where you coach, not your street.
 * Goes through here so the editor never talks to Photon itself, and repeat searches come from the cache.
 */
export type Place = { label: string; detail: string }

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 80) ?? ""
  if (q.length < 2) return NextResponse.json({ places: [] })
  const home = HOME[request.nextUrl.searchParams.get("currency")?.toUpperCase() ?? ""] ?? null
  return NextResponse.json({ places: await search(q.toLowerCase(), home) })
}

// Places in these countries read better with their state or nation: "Glasgow, Scotland", "Austin, Texas".
const BY_STATE = new Set(["GB", "US", "CA", "AU"])

type Feature = { properties: { name?: string; county?: string; state?: string; country?: string; countrycode?: string; type?: string } }

// Places in the coach's own country come first, judged from the currency they charge in.
const HOME: Record<string, string> = { GBP: "GB", USD: "US", CAD: "CA", AUD: "AU", NZD: "NZ" }

async function search(q: string, home: string | null): Promise<Place[]> {
  "use cache"
  cacheLife("days")
  const url = new URL("https://photon.komoot.io/api/")
  url.searchParams.set("q", q)
  url.searchParams.set("limit", "12")
  url.searchParams.set("lang", "en")
  for (const layer of ["city", "district", "locality", "county", "state", "country"]) url.searchParams.append("layer", layer)
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Practice coaching app" }, signal: AbortSignal.timeout(4000) })
    if (!res.ok) return []
    const { features } = (await res.json()) as { features: Feature[] }
    const seen = new Set<string>()
    const places: Place[] = []
    const ranked = home ? [...features].sort((a, b) => Number(b.properties.countrycode === home) - Number(a.properties.countrycode === home)) : features
    for (const { properties: p } of ranked) {
      if (!p.name) continue
      const kind = p.type === "state" ? "Region" : p.type === "country" ? "Country" : null
      // Short enough for a profile: "Manchester, England", "Austin, Texas", "Lisbon, Portugal".
      const region = p.type === "country" ? null : BY_STATE.has(p.countrycode ?? "") ? (p.state ?? p.country) : p.country
      const label = [p.name, region !== p.name ? region : null].filter(Boolean).join(", ")
      if (seen.has(label)) continue
      seen.add(label)
      places.push({ label, detail: [kind, p.county, p.state, p.country].filter((x) => x && x !== p.name).filter((x, i, a) => a.indexOf(x) === i).join(", ") })
    }
    return places.slice(0, 6)
  } catch {
    return []
  }
}
