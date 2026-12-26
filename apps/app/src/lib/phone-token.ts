import "server-only"
import { AsyncLocalStorage } from "node:async_hooks"

/**
 * The iPhone app's session. The website keeps a coach's session in cookies; the app sends its token with each
 * request instead. Only lib/phone.ts sets this, for the length of one /api/phone request or one look at the coach's
 * own page (p/[handle]/preview), so nowhere else in Practice takes a token this way.
 */
const token = new AsyncLocalStorage<string>()

export const phoneToken = () => token.getStore()
export const withPhoneToken = <T>(value: string, work: () => Promise<T>) => token.run(value, work)
