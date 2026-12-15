import {
  CalendarDays, ClipboardCheck, CreditCard, House, IdCard, Inbox, LibraryBig, NotebookText, Users,
  type LucideIcon,
} from "lucide-react"

export type NavKey = "home" | "inbox" | "calendar" | "clients" | "check-ins" | "programs" | "content" | "billing" | "profile"

export type NavItem = { key: NavKey; href: string; label: string; icon: LucideIcon }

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
      { key: "programs", href: "/plans", label: "Plans", icon: NotebookText },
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

/** Bottom tab bar on phones; everything else lives under "More". */
export const MOBILE_TABS: NavKey[] = ["home", "inbox", "clients", "calendar"]

export const HELP_URL = process.env.NEXT_PUBLIC_HELP_URL ?? "https://ourpractice.co/help"
