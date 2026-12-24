import { helpUrl } from "@/lib/nav"

/**
 * Where a coach's clients might be now, and the quickest way to get the list out. `list` is how: a file to
 * download, or a page to copy from, for tools with no download. The help centre has the full guide for each.
 * Checked against each tool's own help pages in December 2026. Keep in step with help/articles.
 */
export type Source = { key: string; name: string; icon: string | null; /** Stands in for a logo we don't have. */ letters?: string; list: "file" | "paste"; steps: string[]; guide: string }

const guide = (slug: string) => helpUrl(`switch-from-${slug}`)

export const SOURCES: Source[] = [
  {
    key: "truecoach", name: "TrueCoach", icon: "/icons/truecoach.png", list: "file", guide: guide("truecoach"),
    steps: ["In TrueCoach, open your client list and choose Export.", "They’ll email you a CSV file. Download it.", "Add it here."],
  },
  {
    key: "trainerize", name: "Trainerize", icon: null, letters: "Tz", list: "file", guide: guide("trainerize"),
    steps: ["In Trainerize on a computer, open Clients and tick the clients you want.", "Choose the export icon at the top right, then Export.", "Add the CSV file here."],
  },
  {
    key: "everfit", name: "Everfit", icon: "/icons/everfit.png", list: "paste", guide: guide("everfit"),
    steps: ["Everfit has no client download, so copy the list instead.", "Open Clients in Everfit, select the names and emails on the page, and copy them.", "Paste them here. You can tidy up before anything’s saved."],
  },
  {
    key: "mypthub", name: "My PT Hub", icon: "/icons/mypthub.png", list: "paste", guide: guide("my-pt-hub"),
    steps: ["Open your client list in My PT Hub, select the names and copy them.", "Paste them here. Add an email or phone number beside each one if you have it."],
  },
  {
    key: "ptdistinction", name: "PT Distinction", icon: null, letters: "PT", list: "paste", guide: guide("pt-distinction"),
    steps: ["Open your client list in PT Distinction, select the names and copy them.", "Paste them here. Add an email or phone number beside each one if you have it."],
  },
  {
    key: "hevycoach", name: "Hevy Coach", icon: "/icons/hevy.png", list: "paste", guide: guide("hevy-coach"),
    steps: ["Open Clients in Hevy Coach, select the names and copy them.", "Paste them here. Add an email or phone number beside each one if you have it."],
  },
  {
    key: "coachrx", name: "CoachRx", icon: null, letters: "Rx", list: "file", guide: guide("coachrx"),
    steps: ["In CoachRx, open Clients.", "Choose Export All (CSV) at the top right, then Export.", "Add the file here."],
  },
  {
    key: "kahunas", name: "Kahunas", icon: null, letters: "K", list: "paste", guide: guide("kahunas"),
    steps: ["Open your client list in Kahunas, select the names and emails, and copy them.", "Paste them here. You can tidy up before anything’s saved."],
  },
  {
    key: "sheet", name: "Google Sheets or Excel", icon: "/icons/googlesheets.svg", list: "file", guide: guide("a-spreadsheet"),
    steps: ["Google Sheets: choose File, Download, then Comma-separated values (.csv).", "Excel: add the .xlsx file as it is.", "You need a column of names. Emails, phone numbers, goals and notes come too if you have them."],
  },
  {
    key: "other", name: "Somewhere else", icon: null, list: "file", guide: guide("another-app"),
    steps: ["If it can export your clients, add the CSV or Excel file here.", "If not, copy your list from the page, or type it, and paste it."],
  },
]

export const sourceOf = (key: string | null | undefined) => SOURCES.find((s) => s.key === key) ?? null
