import {
  Blocks, CalendarDays, CreditCard, Dumbbell, House, IdCard, Inbox, LibraryBig, Salad, Users,
  type LucideIcon,
} from "lucide-react"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"

export type NavKey = "home" | "inbox" | "clients" | "calendar" | "training" | "nutrition" | "content" | "apps" | "profile" | "billing"

/** `needs`: only shown to practices that coach it (see lib/offers). */
export type NavItem = { key: NavKey; href: string; label: string; icon: LucideIcon; needs?: "training" | "nutrition" }

/**
 * In order of how often a coach goes there. The first group has no heading: Home, Inbox and Calendar are
 * where every day starts. Check-ins and consults live in Calendar, alongside the sessions they
 * belong to. Coaching is the clients, what they're given, and the apps they use it in; Business is how the practice gets clients and paid.
 */
export const NAV_GROUPS: { label: string | null; items: NavItem[] }[] = [
  {
    label: null,
    items: [
      { key: "home", href: "/home", label: "Home", icon: House },
      { key: "inbox", href: "/inbox", label: "Inbox", icon: Inbox },
      { key: "calendar", href: "/calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  {
    label: "Coaching",
    items: [
      { key: "clients", href: "/clients", label: "Clients", icon: Users },
      { key: "training", href: "/training", label: "Training", icon: Dumbbell, needs: "training" },
      { key: "nutrition", href: "/nutrition", label: "Nutrition", icon: Salad, needs: "nutrition" },
      { key: "content", href: "/content", label: "Content", icon: LibraryBig },
      { key: "apps", href: "/apps", label: "Apps", icon: Blocks },
    ],
  },
  {
    label: "Business",
    items: [
      { key: "profile", href: "/profile", label: "Profile", icon: IdCard },
      { key: "billing", href: "/billing", label: "Billing", icon: CreditCard },
    ],
  },
]

export const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items)

export const showsItem = (item: NavItem, offers: Offers) =>
  item.needs === "training" ? coachesTraining(offers) : item.needs === "nutrition" ? coachesNutrition(offers) : true

/** Bottom tab bar on phones; everything else lives under "More". */
export const MOBILE_TABS: NavKey[] = ["home", "inbox", "clients", "calendar"]

/** The help centre is part of the website (built from /help). */
export const HELP_URL = process.env.NEXT_PUBLIC_HELP_URL ?? (process.env.NODE_ENV === "development" ? "http://localhost:8000/help/" : "https://ourpractice.co/help/")
export const helpUrl = (article: string) => `${HELP_URL}${article}/`
