export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

type Email = {
  siteUrl: string
  title: string
  body: string
  button: string
  url: string
  /** HTML, so escape anything in it that isn't ours. */
  footer: string
  /** What an inbox shows after the subject. The body, unless this says something better. */
  preview?: string
  /** For the emails worth making more of: a picture across the top, bigger words and what to do next. */
  welcome?: { image: string; alt: string; steps: { title: string; body: string }[] }
}

/**
 * How our emails look: the website's paper background, a white card and one orange button. Tables and inline
 * styles because Outlook and Gmail need them; the classes are only for dark mode and phones.
 * supabase/templates/sign-in-code.html is the same design, as Supabase sends that one.
 */
export function emailHtml({ siteUrl, title, body, button, url, footer, preview = body, welcome }: Email) {
  const steps = welcome?.steps.map((s, i) => `
<tr><td width="44" valign="top" style="padding:0 0 20px"><div class="num" style="width:28px;height:28px;border-radius:14px;background:#ece3d4;color:#111111;font-size:13px;line-height:28px;font-weight:600;text-align:center">${i + 1}</div></td>
<td valign="top" style="padding:3px 0 20px"><p class="ink" style="margin:0;font-size:15px;line-height:22px;font-weight:600;color:#111111">${esc(s.title)}</p><p class="text" style="margin:2px 0 0;font-size:14px;line-height:21px;color:#57534d">${esc(s.body)}</p></td></tr>`).join("")
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(title)}</title><style>
@media (prefers-color-scheme: dark) { .bg { background: #1a1918 !important } .card { background: #242220 !important; border-color: #383530 !important } .ink { color: #f4f2ee !important } .text { color: #b5afa6 !important } .small, .small a { color: #99938a !important } .rule { border-color: #383530 !important } .num { background: #3d3831 !important; color: #f4f2ee !important } }
@media (max-width: 480px) { .pad { padding: 28px 24px ${welcome ? 12 : 28}px !important } .big { font-size: 27px !important; line-height: 32px !important } .wide { display: block !important; text-align: center !important } }
</style></head><body class="bg" style="margin:0;padding:0;background:#f4f2ee">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f2ee;font-family:Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"><tr><td align="center" style="padding:32px 16px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${welcome ? 560 : 480}px;text-align:left">
<tr><td style="padding:0 4px 20px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td><img src="${siteUrl}/icon-192.png" class="card" width="32" height="32" alt="" style="display:block;border:1px solid #e2ded7;border-radius:9px"></td><td class="ink" style="padding-left:10px;font-size:18px;font-weight:600;letter-spacing:-.02em;color:#111111">Practice</td></tr></table></td></tr>
<tr><td class="card" style="background:#ffffff;border:1px solid #e2ded7;border-radius:20px">
${welcome ? `<img src="${siteUrl}${welcome.image}" width="558" alt="${esc(welcome.alt)}" style="display:block;width:100%;height:auto;border-radius:19px 19px 0 0">` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pad" style="padding:${welcome ? "36px 40px 20px" : "30px 32px 32px"}">
<h1 class="ink${welcome ? " big" : ""}" style="margin:0;font-weight:600;letter-spacing:-.03em;color:#111111;${welcome ? "font-size:32px;line-height:38px" : "font-size:22px;line-height:28px"}">${esc(title)}</h1>
<p class="text" style="margin:${welcome ? "12px 0 26px;font-size:17px;line-height:26px" : "8px 0 22px;font-size:16px;line-height:24px"};color:#57534d">${esc(body)}</p>
<a class="wide" href="${esc(url)}" style="display:inline-block;background:#e8692b;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;line-height:20px;padding:13px 22px;border-radius:10px">${esc(button)}</a>
${steps ? `<table role="presentation" class="rule" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:34px;border-top:1px solid #e2ded7"><tr><td colspan="2" style="height:28px;font-size:0">&nbsp;</td></tr>${steps}</table>` : ""}
</td></tr></table>
</td></tr>
<tr><td class="small" style="padding:20px 4px 0;font-size:13px;line-height:19px;color:#6f6b65">${footer}</td></tr>
</table>
</td></tr></table>
</body></html>`
}
