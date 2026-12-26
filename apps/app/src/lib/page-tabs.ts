/** The tabs along the top of a page. They're here, not in the page, so that they show while the page is still loading. */
export type PageTab = { v: string; l: string; href: string }

/** A page's tabs, the first of which is the page itself. */
const tabs = (path: string, first: { v: string; l: string }, ...rest: { v: string; l: string }[]): PageTab[] => [{ ...first, href: path }, ...rest.map((t) => ({ ...t, href: `${path}?tab=${t.v}` }))]

export const INBOX_TABS: PageTab[] = [
  { v: "all", l: "All", href: "/inbox" },
  ...[{ v: "unread", l: "Unread" }, { v: "enquiry", l: "Enquiries" }, { v: "message", l: "Messages" }, { v: "archived", l: "Archived" }].map((t) => ({ ...t, href: `/inbox?filter=${t.v}` })),
]
export const PROFILE_TABS = tabs("/profile", { v: "profile", l: "Public page" }, { v: "form", l: "Enquiry form" })
/** Every request and what's been paid; clients paying regularly; what the practice sells; and how clients can pay. */
export const BILLING_TABS = tabs("/billing", { v: "payments", l: "Payments" }, { v: "subscriptions", l: "Subscriptions" }, { v: "services", l: "Services" }, { v: "methods", l: "Payment methods" })
export const APPS_TABS: PageTab[] = [{ v: "training", l: "Training", href: "/apps?tab=training" }, { v: "nutrition", l: "Nutrition", href: "/apps?tab=nutrition" }]
/** Each is short: the practice itself, what to be told about, the waiver clients sign, what it pays for Practice, bringing other coaches to it, apps it's connected to, AI assistants, and data. */
export const SETTINGS_TABS = tabs(
  "/settings", { v: "general", l: "General" }, { v: "notifications", l: "Notifications" }, { v: "waiver", l: "Waiver" }, { v: "subscription", l: "Subscription" }, { v: "referrals", l: "Referrals" },
  { v: "connections", l: "Connections" }, { v: "ai", l: "AI assistants" }, { v: "data", l: "Data and account" },
)
