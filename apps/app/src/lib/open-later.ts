/**
 * Opens a new tab straight away (while the click still counts, so it isn't blocked as a pop-up),
 * then sends it to an address that has to be fetched first, such as a signed certificate link.
 */
export async function openLater(getUrl: () => Promise<{ url?: string; error?: string }>, onError: (message: string) => void) {
  const tab = window.open("about:blank", "_blank")
  if (tab) tab.opener = null
  const res = await getUrl()
  if (res.url && tab) tab.location.href = res.url
  else if (res.url) window.location.href = res.url
  else {
    tab?.close()
    onError(res.error ?? "Couldn't open that.")
  }
}
