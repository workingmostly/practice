/** Turns a business name into a profile handle: "Jess Carter Coaching" → "jess-carter-coaching". */
export function toHandle(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "")
}

export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/

export function handleProblem(handle: string): string | null {
  if (handle.length < 3) return "At least 3 characters."
  if (handle.length > 40) return "40 characters at most."
  if (!HANDLE_RE.test(handle)) return "Lowercase letters, numbers and hyphens only, not at the start or end."
  return null
}
