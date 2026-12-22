/** The web address in what someone pasted or typed, with https:// added if it was left off. Null if it isn't one. */
export function pastedLink(text: string): string | null {
  const t = text.trim()
  if (!t || /\s/.test(t)) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `https://${t}`)
    // Not an email address. A name, a dot and an ending: enough to tell a link from a word still being typed.
    return /^https?:$/.test(url.protocol) && !url.username && /[^.]\.[a-z][a-z\d-]+$/i.test(url.hostname) ? url.toString() : null
  } catch {
    return null
  }
}
