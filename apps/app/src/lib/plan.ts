/**
 * What Practice charges coaches, as on the website: the first two active clients are free, then £2 a
 * month for each, never more than £100. Paused, archived and lead clients don't count. Paying for at
 * least one seat is what Pro is: a running plan (`live`) turns on its extras.
 * Practice's admins can give a practice extra free seats, so wherever a practice is known, use its own
 * number (`free`, from freeSeats) rather than FREE_CLIENTS.
 * Change these with the website's pricing (apps/site) and enforce_client_limit() in the database.
 */
export const FREE_CLIENTS = 2
/** A practice's free seats: everyone's, and any extra it's been given. No end to them if it was given everything (`unlimited`), so nothing ever needs paying for. */
export const freeSeats = (extra: number | null | undefined, unlimited = false) => (unlimited ? Infinity : FREE_CLIENTS + (extra ?? 0))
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

/** What the next bill comes to, and how much of their money off it uses. */
export const nextBill = (cost: number, credit: number) => ({ due: Math.max(cost - credit, 0), off: Math.min(cost, credit) })

/** Seats they can fill now without paying first. A running plan adds seats as it goes, so there's no end to them. */
export const openSeats = (plan: Pick<Plan, "active" | "free" | "live">) => (plan.live ? Infinity : Math.max(plan.free - plan.active, 0))

/** "£6", or "£6.40" when there are pennies. */
export const pounds = (pence: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: pence % 100 ? 2 : 0 }).format(pence / 100)

const BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay" }
export type SavedCard = { brand: string; last4: string; /** The bank, when Stripe says. */ issuer: string | null }
export const cardName = (card: SavedCard) => `${BRANDS[card.brand] ?? "Card"} ending ${card.last4}`

const LIVE = ["active", "trialing", "past_due"]
/** Whether a Stripe status lets the practice go past the free clients. The same list is in practice_has_pro(). */
export const isLive = (status: string | null | undefined) => LIVE.includes(status ?? "")

/** Whether a practice has Pro: it's paying for it, or was given everything. The same as practice_has_pro() in the database. */
export const hasPro = (status: string | null | undefined, unlimited: boolean | null | undefined) => Boolean(unlimited) || isLive(status)

export type Plan = {
  active: number
  /** Their free seats, with any extra they've been given. */
  free: number
  /** Paid seats they hold, filled or not: at least one on Pro. */
  reserved: number
  /** They're on Pro: a paid plan is running, or they were given everything. */
  live: boolean
  /** Every client and everything in Pro, free for good. Nothing to pay, and no seats to count. */
  unlimited: boolean
  /** The last payment failed; Stripe is trying again. */
  pastDue: boolean
  /** More active clients than the free plan covers, and no paid plan. */
  over: boolean
  /** Paid for before, but not now. */
  ended: boolean
  /** When it stops, if they've cancelled. */
  endsOn: string | null
  renewsOn: string | null
  /** Pence still to come off their bills, from referring coaches. */
  credit: number
  /** The card saved for paying Practice. It can be added before they go Pro. */
  card: SavedCard | null
  owner: boolean
}

/** The fewest and most seats they could have in all. Seats with a client in them stay, and Pro always has one that's paid for. */
export const roomLimits = ({ active, free }: Pick<Plan, "active" | "free">) => ({ least: Math.max(active, free + LEAST_SEATS), most: Math.max(active, free + MAX_SEATS) })
/** The seats to hold for this much room. With none empty there's nothing to hold: what they pay follows their clients. */
export const reservedFor = (room: number, { active, free }: Pick<Plan, "active" | "free">) => (room > active ? room - free : 0)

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

/** Something about the plan the coach needs to sort out, or nothing. */
export function planProblem(plan: Plan): string | null {
  if (plan.pastDue) return "Your last payment for Practice didn't go through. Check your card so you can keep adding clients."
  if (plan.over) return `You have ${plan.active} active clients and ${plan.free} free seats. Go Pro to add or reactivate clients.`
  return null
}

/** What the seats are made of, and how the price moves. */
export function seatsLine({ live, reserved, active, free }: Plan, room: number) {
  if (!live) return `Your first ${free} seats are always free.`
  if (planCost(active, reserved, free) === CAP_PENCE) return "You're at the most you'll ever pay. Any more clients are free."
  const made = room > free ? `${free} free, ${room - free} at ${pounds(SEAT_PENCE)} each. ` : ""
  return made + (reserved >= active - free ? "Pause a client and their seat is free for someone else." : "Pause a client and you stop paying for them.")
}
