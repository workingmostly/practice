import { EyeOff, MessageSquareText, UserRoundPlus } from "lucide-react"

const EXTRAS = [
  { icon: MessageSquareText, text: "Ask Claude or ChatGPT about your practice" },
  { icon: EyeOff, text: "Hide “Powered by Practice” on your profile" },
]
const ALL = [{ icon: UserRoundPlus, text: "As many clients as you like" }, ...EXTRAS]

/** What Pro adds. `extras`: leaves out the clients, where they're already choosing how many. */
export function ProFeatures({ extras = false }: { extras?: boolean }) {
  return (
    <ul className="grid gap-2 text-sm">
      {(extras ? EXTRAS : ALL).map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-2.5"><Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />{text}</li>
      ))}
    </ul>
  )
}
