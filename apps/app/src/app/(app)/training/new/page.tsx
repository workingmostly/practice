import { redirect } from "next/navigation"

/** New programs are made in a dialog on the Plans page; this keeps old links working. */
export default function Page() {
  redirect("/training?new=1")
}
