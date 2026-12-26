import "server-only"
import { z } from "zod"
import type { McpServer, ServerContext } from "@modelcontextprotocol/server"
import { scopeFor } from "./auth"
import * as data from "./data"

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const

/** Runs a tool as the coach behind the request and returns its answer as JSON text. */
async function answer(ctx: ServerContext, fn: (s: Awaited<ReturnType<typeof scopeFor>>) => Promise<unknown>) {
  try {
    const result = await fn(await scopeFor(ctx.http?.authInfo))
    const error = result && typeof result === "object" && "error" in result ? String((result as { error: unknown }).error) : null
    return { content: [{ type: "text" as const, text: error ?? JSON.stringify(result) }], isError: Boolean(error) }
  } catch (e) {
    console.error("mcp tool", e)
    return { content: [{ type: "text" as const, text: e instanceof Error ? e.message : "Something went wrong reading Practice." }], isError: true }
  }
}

/** The Practice MCP tools. Read-only for now: nothing here changes, sends or deletes anything. */
export function registerTools(server: McpServer) {
  server.registerTool("list_clients", {
    title: "List clients",
    description: "The coach's clients with their goals, current training and nutrition plans, next session, last check-in, apps and preferred contact method.",
    inputSchema: z.object({
      status: z.enum(["active", "paused", "lead", "archived", "all"]).default("active").describe("Which clients to include. Defaults to active ones."),
    }),
    annotations: READ_ONLY,
  }, ({ status }, ctx) => answer(ctx, (s) => data.listClients(s, status)))

  server.registerTool("get_client", {
    title: "Get a client",
    description: "Everything about one client: contact details, goals, notes, current training plan and nutrition plan, supplements, upcoming sessions, recent check-ins with notes, and recent payments.",
    inputSchema: z.object({ client: z.string().min(1).max(120).describe("The client's name (or part of it) or id.") }),
    annotations: READ_ONLY,
  }, ({ client }, ctx) => answer(ctx, (s) => data.getClient(s, client)))

  server.registerTool("list_check_ins", {
    title: "List check-ins",
    description: "Check-ins scheduled around now, and the active clients who haven't checked in within the period (with when they last did). Use it for questions like “who hasn't checked in this week?”.",
    inputSchema: z.object({
      days: z.number().int().min(1).max(90).default(7).describe("How many days back (and ahead) to look. Defaults to 7."),
      status: z.enum(["upcoming", "to_review", "done", "missed"]).optional().describe("Only check-ins with this status."),
    }),
    annotations: READ_ONLY,
  }, ({ days, status }, ctx) => answer(ctx, (s) => data.listCheckIns(s, days, status)))

  server.registerTool("list_upcoming_sessions", {
    title: "List upcoming sessions",
    description: "Sessions, check-in calls and other events in the coach's calendar from now on, with client, time, place and Meet link.",
    inputSchema: z.object({ days: z.number().int().min(1).max(31).default(7).describe("How many days ahead. Defaults to 7.") }),
    annotations: READ_ONLY,
  }, ({ days }, ctx) => answer(ctx, (s) => data.listUpcoming(s, days)))

  server.registerTool("billing_summary", {
    title: "Billing summary",
    description: "Money collected in a month (by client), and everything still unpaid or failed. Use it for questions like “how much have I billed this month?”.",
    inputSchema: z.object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe("The month as YYYY-MM. Defaults to the current month."),
    }),
    annotations: READ_ONLY,
  }, ({ month }, ctx) => answer(ctx, (s) => data.billingSummary(s, month)))

  server.registerTool("list_programs", {
    title: "List training plans",
    description: "The coach's training plans and templates: length, day names and which clients are on each.",
    inputSchema: z.object({}),
    annotations: READ_ONLY,
  }, (_args, ctx) => answer(ctx, (s) => data.listPrograms(s)))

  server.registerTool("get_program", {
    title: "Get a training plan",
    description: "A training plan in full: each day with its exercises, sets, reps, load, rest and notes, or for a run, ride or swim, its steps and how hard each is. Give a plan name, or a client to get what they’re on now.",
    inputSchema: z.object({
      program: z.string().max(120).optional().describe("The training plan's name (or part of it) or id."),
      client: z.string().max(120).optional().describe("A client's name or id, to get the training plan they're on now."),
    }),
    annotations: READ_ONLY,
  }, (args, ctx) => answer(ctx, (s) => data.getProgram(s, args)))

  server.registerTool("list_nutrition_plans", {
    title: "List nutrition plans",
    description: "The coach's nutrition plans and templates: calories, macros, notes, anything extra (more targets, foods to eat more or less of, meals), supplements and which clients are on each.",
    inputSchema: z.object({}),
    annotations: READ_ONLY,
  }, (_args, ctx) => answer(ctx, (s) => data.listNutritionPlans(s)))
}
