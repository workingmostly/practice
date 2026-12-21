import { redirect } from "next/navigation"
import { checkInsHref } from "@/components/check-ins/check-ins-list"

/** Check-ins now live in Calendar, as a tab. Old links (and bookmarks) land there. */
export default async function Page({ searchParams }: PageProps<"/check-ins">) {
  const status = (await searchParams).status
  redirect(checkInsHref(typeof status === "string" ? status : undefined))
}
