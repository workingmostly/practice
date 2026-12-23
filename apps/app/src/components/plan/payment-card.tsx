import { PracticeLogo } from "@practice/brand/logo"
import { bankForIssuer } from "@/lib/banks"
import type { SavedCard } from "@/lib/plan"
import { cn } from "@/lib/utils"

/**
 * The card on file, drawn small: in its bank's name and colour when Stripe says which bank it is, otherwise
 * Practice's own. The network's mark and last four digits are always the real card's.
 */
export function PaymentCard({ card }: { card: SavedCard | null }) {
  const bank = card ? bankForIssuer(card.issuer) : null
  return (
    <span aria-hidden style={bank ? { backgroundColor: bank.color } : undefined} className={cn(
      "flex h-[60px] w-24 shrink-0 flex-col justify-between rounded-[9px] p-2 text-[10px] leading-none font-medium",
      !card ? "border border-dashed border-border text-subtle" : bank ? "text-white shadow-(--card-shadow)" : "border border-[#CDBFA8] bg-[#ECE3D4] text-[#111111]",
    )}>
      {bank ? <span className="truncate">{bank.name}</span> : <PracticeLogo className="h-2.5 w-auto self-start" />}
      <span className="flex items-end justify-between tabular-nums">
        {card ? `•• ${card.last4}` : "••••"}
        {card ? <NetworkMark brand={card.brand} plain={Boolean(bank)} /> : null}
      </span>
    </span>
  )
}

/** The network's mark. `plain` is for a bank's colour, where Visa's blue would disappear. */
function NetworkMark({ brand, plain }: { brand: string; plain: boolean }) {
  if (brand === "visa") return <span className={cn("text-[13px] leading-[10px] font-extrabold tracking-[-.04em] italic", plain ? "text-white" : "text-[#1434CB]")}>VISA</span>
  if (brand === "mastercard") {
    return (
      <svg viewBox="0 0 24 15" className="h-3.5 w-auto">
        <circle cx="7.5" cy="7.5" r="7.5" fill="#EB001B" />
        <circle cx="16.5" cy="7.5" r="7.5" fill="#F79E1B" />
        <path d="M12 1.5a7.5 7.5 0 0 1 0 12 7.5 7.5 0 0 1 0-12Z" fill="#FF5F00" />
      </svg>
    )
  }
  if (brand === "amex") return <span className="rounded-[2px] bg-[#016FD0] px-1 py-0.5 text-[7px] font-bold text-white">AMEX</span>
  return null
}
