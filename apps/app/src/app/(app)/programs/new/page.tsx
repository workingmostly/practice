import { redirect } from "next/navigation"

/** New programs are made in a dialog on the Programs page; this keeps old links working. */
export default function Page() {
  redirect("/programs?new=1")
}
