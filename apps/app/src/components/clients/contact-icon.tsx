import { Mail, MessageCircle, MessageSquareText, Phone, type LucideProps } from "lucide-react"
import { cn } from "@/lib/utils"

// Brand glyphs drawn in lucide's outline style so they sit with the other icons.
// Paths from Tabler Icons (MIT).
function WhatsApp(props: LucideProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props} className={cn("size-4", props.className)}>
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  )
}

function Instagram(props: LucideProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props} className={cn("size-4", props.className)}>
      <path d="M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
      <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0-6 0" />
      <path d="M16.5 7.5v.01" />
    </svg>
  )
}

const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  whatsapp: WhatsApp,
  email: Mail,
  phone: Phone,
  sms: MessageSquareText,
  instagram: Instagram,
}

/** The icon for a way of contacting a client. Use it wherever contact details appear. */
export function ContactIcon({ method, className }: { method: string | null | undefined; className?: string }) {
  const Icon = (method && ICONS[method]) || MessageCircle
  return <Icon className={cn("size-4 shrink-0", className)} aria-hidden />
}
