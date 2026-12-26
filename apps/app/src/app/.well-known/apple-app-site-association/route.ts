/** Lets the iPhone app open the link in its own sign-in emails, and nothing else. Apple reads this when the app is installed. */
export function GET() {
  return Response.json({ applinks: { details: [{ appIDs: ["ANGW49E673.co.ourpractice.app"], components: [{ "/": "/auth/app" }] }] } })
}
