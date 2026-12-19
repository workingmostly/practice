import {
  CalendarDays, ClipboardCheck, CreditCard, Dumbbell, House, IdCard, Inbox, LibraryBig, Salad, Users,
  type LucideIcon,
} from "lucide-react"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"

export type NavKey = "home" | "inbox" | "calendar" | "clients" | "check-ins" | "training" | "nutrition" | "content" | "billing" | "profile"

/** `needs`: only shown to practices that coach it (see lib/offers). */
export type NavItem = { key: NavKey; href: string; label: string; icon: LucideIcon; needs?: "training" | "nutrition" }

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { key: "home", href: "/home", label: "Home", icon: House },
      { key: "inbox", href: "/inbox", label: "Inbox", icon: Inbox },
      { key: "calendar", href: "/calendar", label: "Calendar", icon: CalendarDays },
      { key: "clients", href: "/clients", label: "Clients", icon: Users },
      { key: "check-ins", href: "/check-ins", label: "Check-ins", icon: ClipboardCheck },
    ],
  },
  {
    label: "Library",
    items: [
      { key: "training", href: "/training", label: "Training", icon: Dumbbell, needs: "training" },
      { key: "nutrition", href: "/nutrition", label: "Nutrition", icon: Salad, needs: "nutrition" },
      { key: "content", href: "/content", label: "Content", icon: LibraryBig },
    ],
  },
  {
    label: "Business",
    items: [
      { key: "billing", href: "/billing", label: "Billing", icon: CreditCard },
      { key: "profile", href: "/profile", label: "Profile", icon: IdCard },
    ],
  },
]

export const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items)

export const showsItem = (item: NavItem, offers: Offers) =>
  item.needs === "training" ? coachesTraining(offers) : item.needs === "nutrition" ? coachesNutrition(offers) : true

/** Bottom tab bar on phones; everything else lives under "More". */
export const MOBILE_TABS: NavKey[] = ["home", "inbox", "clients", "calendar"]

export const HELP_URL = process.env.NEXT_PUBLIC_HELP_URL ?? "https://ourpractice.co/help"
