import { getInbox, type InboxFilter } from "@/lib/data/inbox"
import { forPhone } from "@/lib/phone"

const FILTERS: InboxFilter[] = ["all", "unread", "archived"]

export const GET = forPhone(async (req) => {
  const asked = new URL(req.url).searchParams.get("filter")
  const inbox = await getInbox(FILTERS.find((f) => f === asked) ?? "all", null)
  return {
    items: inbox.items.map((i) => ({
      id: i.id, name: i.from_name || i.from_email || "Someone", subject: i.subject,
      preview: i.body?.replace(/\s+/g, " ").trim().slice(0, 160) || null, when: i.when, unread: !i.read_at, archived: Boolean(i.archived_at),
    })),
  }
})
