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

/** The website's typeface, for the inboxes that load one (Apple Mail, mostly). The others use the device's own. */
const FONT = "https://www.ourpractice.co/fonts/geist-latin.woff2"
const SANS = "Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"

/**
 * How our emails look: the top of the website. A white page, the logo, then a paper panel with a centred heading and
 * one orange button. Tables and inline styles because Outlook and Gmail need them; the classes are only for dark mode
 * and phones. The pictures have see-through backgrounds, so they sit on the panel whatever colour an inbox makes it.
 * supabase/templates/sign-in-code.html is the same design, as Supabase sends that one.
 */
export function emailHtml({ siteUrl, title, body, button, url, footer, preview = body, welcome }: Email) {
  const steps = welcome?.steps.map((s, i) => `
<tr><td class="rule" width="46" valign="top" style="padding:20px 0;${i ? "border-top:1px solid #e2ded7" : ""}"><div class="num" style="width:30px;height:30px;border-radius:15px;background:#ece3d4;color:#111111;font-size:14px;line-height:30px;font-weight:500;text-align:center">${i + 1}</div></td>
<td class="rule" valign="top" style="padding:20px 0;${i ? "border-top:1px solid #e2ded7" : ""}"><p class="ink" style="margin:0;font-size:16px;line-height:24px;font-weight:600;letter-spacing:-.01em;color:#111111">${esc(s.title)}</p><p class="text" style="margin:2px 0 0;font-size:15px;line-height:22px;color:#57534d">${esc(s.body)}</p></td></tr>`).join("")
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(title)}</title><!--[if mso]><style>* { font-family: Arial, sans-serif !important }</style><![endif]--><style>
@font-face { font-family: Geist; src: url(${FONT}) format("woff2"); font-weight: 100 900; mso-font-alt: Arial }
.dark { display: none }
@media (prefers-color-scheme: dark) { .bg { background: #1a1918 !important } .panel { background: #262421 !important; border-color: #383530 !important } .ink { color: #f4f2ee !important } .text { color: #b5afa6 !important } .small, .small a { color: #99938a !important } .rule { border-color: #383530 !important } .num { background: #3d3831 !important; color: #f4f2ee !important } .light { display: none !important } .dark { display: block !important } }
@media (max-width: 480px) { .pad { padding: ${welcome ? "40px 22px 32px" : "40px 24px 44px"} !important } .title { font-size: ${welcome ? 34 : 26}px !important; line-height: ${welcome ? 37 : 31}px !important } .steps { padding: 16px 8px 8px !important } }
</style></head><body class="bg" style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;font-family:${SANS}"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${welcome ? 600 : 520}px">
<tr><td align="center" style="padding:0 0 26px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td><img src="${siteUrl}/email/logo.png" class="light" width="30" height="24" alt="" style="display:block"><!--[if !mso]><!--><img src="${siteUrl}/email/logo-dark.png" class="dark" width="30" height="24" alt="" style="display:none"><!--<![endif]--></td><td class="ink" style="padding-left:7px;font-size:21px;line-height:26px;font-weight:500;letter-spacing:-.03em;color:#111111">Practice</td></tr></table></td></tr>
<tr><td class="panel" align="center" style="background:#f4f2ee;border:1px solid #e2ded7;border-radius:28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pad" align="center" style="padding:${welcome ? "56px 40px 40px" : "48px 40px 52px"}">
<h1 class="ink title" style="margin:0;font-weight:600;letter-spacing:-.035em;color:#111111;font-size:${welcome ? 42 : 30}px;line-height:${welcome ? 46 : 35}px;text-wrap:balance">${esc(title)}</h1>
<p class="text" style="margin:${welcome ? 16 : 10}px auto 26px;max-width:${welcome ? 430 : 380}px;font-size:${welcome ? 18 : 17}px;line-height:${welcome ? 27 : 25}px;color:#57534d;text-wrap:balance">${esc(body)}</p>
<a href="${esc(url)}" style="display:inline-block;background:#e8692b;color:#ffffff;text-decoration:none;font-weight:500;font-size:16px;line-height:20px;letter-spacing:-.01em;padding:13px 20px;border-radius:11px">${esc(button)}</a>
</td></tr></table>
${welcome ? `<img src="${siteUrl}${welcome.image}" width="598" alt="${esc(welcome.alt)}" style="display:block;width:100%;height:auto;border-radius:0 0 27px 27px">` : ""}
</td></tr>
${steps ? `<tr><td class="steps" style="padding:24px 32px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="text-align:left">${steps}</table></td></tr>` : ""}
<tr><td class="small rule" align="center" style="padding:${steps ? 24 : 28}px 16px 0;${steps ? "border-top:1px solid #e2ded7;" : ""}font-size:13px;line-height:20px;color:#6f6b65">${footer}<br><a href="https://www.ourpractice.co" style="color:#6f6b65">ourpractice.co</a> &nbsp;·&nbsp; <a href="https://www.ourpractice.co/help/" style="color:#6f6b65">Help centre</a></td></tr>
</table>
</td></tr></table>
</body></html>`
}
