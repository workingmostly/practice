import { EyeOff, Globe, MessageSquareText } from "lucide-react"

const EXTRAS = [
  { icon: MessageSquareText, text: "Ask Claude or ChatGPT about your practice" },
  { icon: EyeOff, text: "Hide “Powered by Practice” on your profile" },
  { icon: Globe, text: "Use your own domain" },
]

/** What Pro adds besides seats, where they're already choosing how many. */
export function ProFeatures() {
  return (
    <ul className="grid gap-2 text-sm">
      {EXTRAS.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-2.5"><Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />{text}</li>
      ))}
    </ul>
  )
}
