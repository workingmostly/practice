import { metadataCorsOptionsRequestHandler, protectedResourceHandler } from "mcp-handler"
import { authServerUrl } from "@/lib/mcp/auth"

/**
 * Tells AI apps where to sign coaches in for the MCP server (RFC 9728). Served at
 * /.well-known/oauth-protected-resource and /.well-known/oauth-protected-resource/api/mcp.
 */
export function GET(request: Request) {
  return protectedResourceHandler({
    authServerUrls: [authServerUrl()],
    resourceUrl: `${new URL(request.url).origin}/api/mcp`,
  })(request)
}

export const OPTIONS = metadataCorsOptionsRequestHandler()
