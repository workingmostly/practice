/**
 * What Practice charges coaches, as on the website: the first two active clients are free, then £2 a
 * month for each, never more than £100. Paused, archived and lead clients don't count. Paying for at
 * least one seat is what Pro is: a running plan (`live`) turns on its extras.
 * Practice's admins can give a practice extra free seats, so wherever a practice is known, use its own
 * number (`free`, from freeSeats) rather than FREE_CLIENTS.
 * Change these with the website's pricing (apps/site) and enforce_client_limit() in the database.
 */
export const FREE_CLIENTS = 2
/** A practice's free seats: everyone's, and any extra it's been given. */
export const freeSeats = (extra: number | null | undefined) => FREE_CLIENTS + (extra ?? 0)
/** Pro keeps this many paid seats until it's cancelled, so pausing a client never switches it off. */
export const LEAST_SEATS = 1
export const SEAT_PENCE = 200
export const CAP_PENCE = 10_000
/** The £100 cap, as seats: Stripe is never told about more than this many. */
export const MAX_SEATS = CAP_PENCE / SEAT_PENCE

/** Seats charged for, up to the cap: one for each extra client, or the number they've `reserved` if that's more. */
export const paidSeats = (active: number, reserved = 0, free = FREE_CLIENTS) => Math.min(Math.max(active - free, reserved, 0), MAX_SEATS)
/** What this many active clients cost a month, with any seats held empty. */
export const planCost = (active: number, reserved = 0, free = FREE_CLIENTS) => paidSeats(active, reserved, free) * SEAT_PENCE
/** Clients there's room for: those they have, or the seats they hold if that's more. */
export const roomFor = (active: number, reserved = 0, free = FREE_CLIENTS) => Math.max(active, free + reserved)

/** "£6", or "£6.40" when there are pennies. */
export const pounds = (pence: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: pence % 100 ? 2 : 0 }).format(pence / 100)

const BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay" }
export type SavedCard = { brand: string; last4: string; /** The bank, when Stripe says. */ issuer: string | null }
export const cardName = (card: SavedCard) => `${BRANDS[card.brand] ?? "Card"} ending ${card.last4}`

const LIVE = ["active", "trialing", "past_due"]
/** Whether a Stripe status lets the practice go past the free clients. The same list is in enforce_client_limit(). */
export const isLive = (status: string | null | undefined) => LIVE.includes(status ?? "")

export type Plan = {
  active: number
  /** Their free seats, with any extra they've been given. */
  free: number
  /** Paid seats they hold, filled or not: at least one on Pro. */
  reserved: number
  /** A paid plan is running: they're on Pro. */
  live: boolean
  /** The last payment failed; Stripe is trying again. */
  pastDue: boolean
  /** More active clients than the free plan covers, and no paid plan. */
  over: boolean
  /** Paid for before, but not now. */
  ended: boolean
  /** When it stops, if they've cancelled. */
  endsOn: string | null
  renewsOn: string | null
  /** The card saved for paying Practice. It can be added before they go Pro. */
  card: SavedCard | null
  owner: boolean
}

/** What a change to the clients needs first, if anything. */
export type PlanGate =
  | { kind: "upgrade"; active: number; adding: number; free: number }
  | { kind: "confirm"; active: number; adding: number; free: number; reserved: number; nextBill?: string | null }

/**
 * Whether making `adding` more clients active needs a card first, or (when it's several at once on a
 * paid plan) a yes to the new price. One at a time on a paid plan just happens: the form says what it costs.
 */
export function gateFor(active: number, live: boolean, adding: number, confirmed = false, reserved = 0, free = FREE_CLIENTS): PlanGate | null {
  if (adding <= 0) return null
  if (!live) return active + adding > free ? { kind: "upgrade", active, adding, free } : null
  return adding > 1 && !confirmed && planCost(active + adding, reserved, free) !== planCost(active, reserved, free) ? { kind: "confirm", active, adding, free, reserved } : null
}
