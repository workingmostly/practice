import { createMcpHandler, withMcpAuth } from "mcp-handler"
import { verifyToken } from "@/lib/mcp/auth"
import { registerTools } from "@/lib/mcp/tools"

/**
 * The Practice MCP server, for AI apps such as Claude and ChatGPT: https://app.ourpractice.co/api/mcp
 * Every request needs a token from Supabase Auth, which coaches grant on /oauth/consent.
 */
const handler = createMcpHandler(registerTools, {
  serverInfo: { name: "Practice", version: "1.0.0" },
  instructions:
    "Practice is a coaching business app. These tools read the signed-in coach's clients, check-ins, calendar, training plans, nutrition plans and billing. " +
    "They can't change anything. Dates are in the coach's timezone.",
})

const authed = withMcpAuth(handler, verifyToken, { required: true })

export { authed as GET, authed as POST, authed as DELETE }
