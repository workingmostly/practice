import { Suspense } from "react"
import { redirect } from "next/navigation"
import { checkInsHref } from "@/components/check-ins/check-ins-list"

/** Check-ins now live in Calendar, as a tab. Old links (and bookmarks) land there. */
export default function Page({ searchParams }: PageProps<"/check-ins">) {
  return (
    <Suspense fallback={null}>
      <Redirect searchParams={searchParams} />
    </Suspense>
  )
}

async function Redirect({ searchParams }: Pick<PageProps<"/check-ins">, "searchParams">): Promise<React.ReactNode> {
  const status = (await searchParams).status
  redirect(checkInsHref(typeof status === "string" ? status : undefined))
}
