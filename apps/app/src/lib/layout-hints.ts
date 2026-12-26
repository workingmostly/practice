/**
 * What only this browser knows about how a page will look: banners the coach has hidden, and what Home had to set up last time.
 * It's kept on <html> as well as in storage, so skeletons can match it with CSS alone, before any of our code has run.
 */
export const HIDDEN_CALLOUT = "practice:apps-callout-hidden:"
export const HIDDEN_EXTRAS = "practice:optional-setup-hidden:"
export const HOME_SETUP = "practice:home-setup"

/** Runs in the page's first moments, and again whenever one of them changes. It's sent as text, so it can't use anything outside itself. */
function read(callout: string, extras: string, home: string) {
  try {
    const d = document.documentElement.dataset, keys = Object.keys(localStorage), was = localStorage.getItem(home)
    d.hiddenCallouts = keys.filter((k) => k.startsWith(callout)).map((k) => k.slice(callout.length)).join(" ")
    d.homeSetup = was === "extras" && keys.some((k) => k.startsWith(extras)) ? "none" : was ?? "none"
  } catch {}
}

export const readLayoutHints = () => read(HIDDEN_CALLOUT, HIDDEN_EXTRAS, HOME_SETUP)
export const LAYOUT_HINTS_SCRIPT = `(${read})(${[HIDDEN_CALLOUT, HIDDEN_EXTRAS, HOME_SETUP].map((k) => JSON.stringify(k)).join(",")})`
