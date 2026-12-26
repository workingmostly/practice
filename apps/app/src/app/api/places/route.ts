import { NextResponse, type NextRequest } from "next/server"
import { findPlaces } from "@/lib/places"

/** Goes through here so the editor never talks to the place search itself, and repeat searches come from the cache. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  return NextResponse.json({ places: await findPlaces(searchParams.get("q"), searchParams.get("currency")) })
}
