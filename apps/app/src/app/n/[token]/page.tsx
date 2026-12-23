import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { FoodDiary } from "@/components/nutrition/food-diary"
import { getNutritionDay } from "./actions"

export const metadata: Metadata = { title: "Your nutrition", robots: { index: false, follow: false } }

/**
 * A client's nutrition link: the targets their coach set, and somewhere to log what they eat against them.
 * It stays the same when their plan changes. Whoever has the link can see and log that client's food; nothing else.
 */
export default function Page({ params }: PageProps<"/n/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar" />}>
      <Diary params={params} />
    </Suspense>
  )
}

async function Diary({ params }: Pick<PageProps<"/n/[token]">, "params">) {
  const { token } = await params
  await connection()
  if (!/^[0-9a-f-]{36}$/.test(token)) notFound()
  const { data, error } = await getNutritionDay(token, new Date().toISOString().slice(0, 10))
  if (!data) {
    if (error?.startsWith("Couldn't")) throw new Error(error)
    notFound()
  }
  return <FoodDiary token={token} initial={data} />
}
