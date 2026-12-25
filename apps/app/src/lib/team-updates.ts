/** The messages Practice sends its own team. What they say; lib/team.ts sends them. */

export type TeamUpdate = { title: string; body: string; /** Where in the app it opens, and what the button says. */ path: string; button: string }
export type Newcomer = { name: string | null; email: string; /** They've been let in. */ access: boolean; /** We invited them, rather than them joining the waitlist. */ invited: boolean }

/** Someone's account is new, or they've come back after being let in. They haven't set up a practice yet. */
export function newcomerUpdate({ name, email, access, invited }: Newcomer): TeamUpdate {
  const who = name || email, detail = name ? email : ""
  if (!access) return { title: `${who} joined the waitlist`, body: detail, path: "/admin?tab=waitlist", button: "Approve them" }
  return { title: invited ? `${who} accepted your invite` : `${who} is in, and setting up their practice`, body: detail, path: "/admin?tab=waitlist", button: "Open Admin" }
}

export type Summary = { day: string; active_day: number; active_week: number; active_month: number; joined: number; set_up: number; waiting: number; practices: number }

const coaches = (n: number) => `${n} ${n === 1 ? "coach" : "coaches"}`

export function summaryUpdate(s: Summary): TeamUpdate {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${s.day}T00:00:00Z`))
  return {
    title: `${coaches(s.active_day)} used Practice yesterday`,
    body: [
      day,
      `Last 7 days: ${coaches(s.active_week)}`,
      `Last 30 days: ${coaches(s.active_month)}`,
      `New yesterday: ${s.joined} joined the waitlist, ${s.set_up} set up a practice`,
      `In all: ${s.practices} ${s.practices === 1 ? "practice" : "practices"}, ${s.waiting} waiting for approval`,
    ].join("\n"),
    path: "/admin", button: "Open Admin",
  }
}

/** Slack reads &, < and > as its own code, so a name can't mention everyone or add a link. */
const plain = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** `text` is what shows in the notification on a phone; the blocks are what shows in the channel. */
export function slackMessage({ title, body, path, button }: TeamUpdate, siteUrl: string) {
  return {
    text: plain(body ? `${title}\n${body}` : title),
    blocks: [
      { type: "section", text: { type: "plain_text", text: title.slice(0, 3000) } },
      ...(body ? [{ type: "context", elements: [{ type: "plain_text", text: body.slice(0, 3000) }] }] : []),
      { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: button }, url: `${siteUrl}${path}` }] },
    ],
  }
}
