export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** How our emails look: plain, with one button. `footer` is HTML, so escape anything in it that isn't ours. */
export function emailHtml({ siteUrl, title, body, button, url, footer }: { siteUrl: string; title: string; body: string; button: string; url: string; footer: string }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><style>@media (prefers-color-scheme: dark) { .button { background: #ece9e3 !important; color: #1a1918 !important } }</style></head><body style="margin:0;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:480px;margin:0 auto">
<img src="${siteUrl}/icon-192.png" width="36" height="36" alt="Practice" style="border-radius:9px;display:block">
<h1 style="margin:24px 0 6px;font-size:20px;line-height:1.3">${esc(title)}</h1>
<p style="margin:0 0 24px">${esc(body)}</p>
<a class="button" href="${esc(url)}" style="display:inline-block;background:#1c1b19;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:11px 18px;border-radius:10px">${esc(button)}</a>
<p style="margin:36px 0 0;font-size:13px;color:#87827a">${footer}</p>
</div></body></html>`
}
