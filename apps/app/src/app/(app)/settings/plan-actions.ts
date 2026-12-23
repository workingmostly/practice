"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import type { CardStart } from "@/lib/checkout"
import { getScope, getUser } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { MAX_SEATS, type SavedCard } from "@/lib/plan"
import { planPortal, setPlanEnding, setReserved, startPlan, startPlanOnSavedCard } from "@/lib/practice-billing"

const seats = z.number().int().min(0).max(MAX_SEATS)

/** The card form for a paid plan, or "paid" once it's running. Called again after paying, to check with Stripe. */
export async function openPlanCard(adding: number, reserved = 0): Promise<CardStart> {
  const n = z.number().int().min(0).max(5000).safeParse(adding)
  const held = seats.safeParse(reserved)
  if (!n.success || !held.success) return { state: "error", error: "Something went wrong. Please try again." }
  const [{ workspace }, user] = await Promise.all([getScope(), getUser()])
  if (workspace.role !== "owner") return { state: "error", error: "Only the owner can add seats." }
  const res = await startPlan(workspace, user.email, n.data, held.data)
  if (res.state === "paid") revalidatePath("/", "layout")
  return res
}

/** The card they've saved, if any, to offer before asking for one. */
export async function savedPlanCard(): Promise<SavedCard | null> {
  return (await getPlan()).card
}

/** Goes Pro on the saved card. `form`: it couldn't be charged that way, and nothing was taken. */
export async function payWithSavedCard(adding: number, reserved = 0): Promise<{ state: "paid" | "form" } | { state: "error"; error: string }> {
  const n = z.number().int().min(0).max(5000).safeParse(adding)
  const held = seats.safeParse(reserved)
  if (!n.success || !held.success) return { state: "error", error: "Something went wrong. Please try again." }
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") return { state: "error", error: "Only the owner can add seats." }
  try {
    if (!(await startPlanOnSavedCard(wsId, n.data, held.data))) return { state: "form" }
  } catch (e) {
    console.error("payWithSavedCard", e instanceof Error ? e.message : e)
    return { state: "error", error: "Something went wrong. Before trying again, reload this page to see if your payment went through." }
  }
  revalidatePath("/", "layout")
  return { state: "paid" }
}

/** Adds or removes seats held for clients to come, on a plan that's running. */
export async function changeSeats(reserved: number): Promise<{ error?: string }> {
  const held = seats.safeParse(reserved)
  if (!held.success) return { error: "Something went wrong. Please try again." }
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change the subscription." }
  try {
    await setReserved(wsId, held.data)
  } catch (e) {
    console.error("changeSeats", e instanceof Error ? e.message : e)
    return { error: "Couldn't change your seats. Please try again." }
  }
  revalidatePath("/", "layout")
  return {}
}

export async function changePlanEnding(ending: boolean): Promise<{ error?: string }> {
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change the subscription." }
  try {
    await setPlanEnding(wsId, ending === true)
  } catch (e) {
    console.error("changePlanEnding", e instanceof Error ? e.message : e)
    return { error: "Couldn't change your subscription. Please try again." }
  }
  revalidatePath("/", "layout")
  return {}
}

/** Off to Stripe to add or change the card or billing details. */
export async function openPlanPortal(card: boolean): Promise<{ error: string }> {
  const [{ workspace }, user] = await Promise.all([getScope(), getUser()])
  if (workspace.role !== "owner") return { error: "Only the owner can change billing details." }
  let url: string
  try {
    url = await planPortal(workspace, user.email, card === true)
  } catch (e) {
    console.error("openPlanPortal", e instanceof Error ? e.message : e)
    return { error: "Couldn't open your billing details. Please try again." }
  }
  redirect(url)
}
