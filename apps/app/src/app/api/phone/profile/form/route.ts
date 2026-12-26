import { saveIntakeForm, type IntakeFormInput } from "@/app/(app)/profile/actions"
import { bodyOf, check, forPhone, ownersOnly } from "@/lib/phone"

type Question = IntakeFormInput["fields"][number]

/** The whole enquiry form, as /api/phone/profile sends it. */
export const PATCH = forPhone(async (req) => {
  await ownersOnly()
  const { on, title, intro, thanks, questions } = await bodyOf(req)
  const fields = (Array.isArray(questions) ? (questions as Question[]) : []).map(({ options, ...q }) => ({
    ...q, ...(q.type === "select" ? { options: (options ?? []).map((o) => String(o).trim()).filter(Boolean) } : {}),
  }))
  check(await saveIntakeForm({ published: on as boolean, title: title as string, intro: typeof intro === "string" && intro.trim() ? intro : null, success_message: thanks as string, fields }))
})
