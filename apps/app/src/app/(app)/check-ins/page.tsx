import { redirect } from "next/navigation"

/** Check-ins are on the calendar, and on each client. Old links (and bookmarks) land there. */
export default function Page() {
  redirect("/calendar")
}
