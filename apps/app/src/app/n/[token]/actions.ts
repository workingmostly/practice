"use server"

import { createClient as createSupabase } from "@supabase/supabase-js"
import { z } from "zod"
import { env } from "@/lib/env"
import { tell } from "@/lib/notify"
import type { SharedNutrition } from "@/lib/nutrition"
import { ANSWERS, type Answer } from "@/lib/supplements"
import type { Database } from "@/lib/supabase/types"

type Result = { data?: SharedNutrition; error?: string }

const Token = z.uuid()
const Day = z.iso.date()
const macro = (max: number) => z.number().min(0).max(max).nullable()
const Item = z.object({
  meal: z.enum(["breakfast", "lunch", "dinner", "snacks"]),
  name: z.string().trim().min(1, "Say what you ate.").max(120),
  calories: z.number({ error: "Add the calories." }).int().min(0).max(10000, "That's too many calories for one thing."),
  protein_g: macro(1000),
  carbs_g: macro(2000),
  fat_g: macro(1000),
})

const db = () => createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })

/** One day of a client's nutrition link. The database checks the link; whoever has it sees this and nothing else. */
export async function getNutritionDay(token: string, day: string): Promise<Result> {
  if (!Token.safeParse(token).success || !Day.safeParse(day).success) return { error: "This link isn't working." }
  const { data, error } = await db().rpc("get_shared_nutrition", { p_token: token, p_day: day })
  if (error) return { error: "Couldn't load your food. Check your connection and try again." }
  return data ? { data: data as unknown as SharedNutrition } : { error: "This link isn't working any more. Ask your coach for a new one." }
}

export async function addFood(token: string, day: string, item: z.input<typeof Item>): Promise<Result> {
  const parsed = Item.safeParse(item)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  if (!Token.safeParse(token).success || !Day.safeParse(day).success) return { error: "This link isn't working." }
  const f = parsed.data
  const { error } = await db().rpc("log_shared_food", {
    p_token: token, p_day: day, p_meal: f.meal, p_name: f.name, p_calories: f.calories, p_protein: f.protein_g, p_carbs: f.carbs_g, p_fat: f.fat_g,
  })
  if (error) return { error: error.message.includes("too many") ? "That's a lot of food for one day. Try again tomorrow." : "Couldn't add that. Please try again." }
  return getNutritionDay(token, day)
}

export async function removeFood(token: string, day: string, id: string): Promise<Result> {
  if (!Token.safeParse(token).success || !Token.safeParse(id).success) return { error: "This link isn't working." }
  const { error } = await db().rpc("remove_shared_food", { p_token: token, p_id: id })
  if (error) return { error: "Couldn't take that off. Please try again." }
  return getNutritionDay(token, day)
}

/** How they're getting on with their supplements. Their coach is only told when there's a new note, and at most once a day. */
export async function answerSupplements(token: string, answer: Answer, note: string): Promise<{ error?: string }> {
  if (!Token.safeParse(token).success || !ANSWERS.some((a) => a.value === answer)) return { error: "This link isn't working." }
  const { data: isNew, error } = await db().rpc("answer_shared_supplements", { p_token: token, p_answer: answer, p_note: String(note ?? "").slice(0, 500) })
  if (error) return { error: "Couldn't save that. Please try again." }
  if (isNew) tell(async (admin) => {
    const { data: c } = await admin.from("clients").select("id, name, workspace_id").eq("nutrition_token", token).maybeSingle()
    return c && {
      wsId: c.workspace_id, kind: "supplement", key: `supplement:${c.id}:${new Date().toISOString().slice(0, 10)}`,
      title: `${c.name} left you a note`, body: "It’s about their supplements.", path: `/clients?client=${c.id}&tab=nutrition`,
    }
  })
  return {}
}
