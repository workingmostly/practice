"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { handleProblem } from "@/lib/handle"
import { toOffers } from "@/lib/offers"

export async function checkHandle(handle: string) {
  const problem = handleProblem(handle)
  if (problem) return { ok: false, message: problem }
  const supabase = await createClient()
  const { data } = await supabase.rpc("handle_available", { p_handle: handle })
  return data ? { ok: true, message: null } : { ok: false, message: "That address is taken. Try another." }
}

export async function createWorkspace(_: unknown, form: FormData) {
  const name = String(form.get("name") ?? "").trim()
  const handle = String(form.get("handle") ?? "").trim().toLowerCase()
  if (!name) return { error: "Add your practice name." }
  const problem = handleProblem(handle)
  if (problem) return { error: problem }

  const offers = toOffers(form.get("offers"))

  const supabase = await createClient()
  const { data: id, error } = await supabase.rpc("create_workspace", { p_name: name, p_handle: handle })
  if (error) {
    return { error: error.code === "23505" ? "That address is taken. Try another." : "Something went wrong. Please try again." }
  }
  // Practices start out coaching both; only write it when that's not what they chose.
  if (id && offers !== "both") await supabase.from("workspaces").update({ offers }).eq("id", id)
  redirect("/home")
}
