// Shows notifications from Practice, and opens the right page when one is tapped. It doesn't touch
// how pages load.
self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()))

self.addEventListener("push", (e) => {
  let n = {}
  try { n = e.data.json() } catch { /* still has to show something */ }
  e.waitUntil(self.registration.showNotification(n.title || "Practice", {
    body: n.body || "", icon: "/icon-192.png", data: { path: n.path || "/home" },
  }))
})

self.addEventListener("notificationclick", (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.path || "/home", self.location.origin)
  if (url.origin !== self.location.origin) return
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
    const tab = open.find((c) => new URL(c.url).pathname === url.pathname) || open[0]
    if (tab) {
      await tab.focus().catch(() => {})
      if (tab.url !== url.href && (await tab.navigate(url.href).catch(() => null))) return
      if (tab.url === url.href) return
    }
    await self.clients.openWindow(url.href)
  })())
})
