import type { ProfileTheme } from "@/lib/profile-theme"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"

export type Question = { id: string; text: string }
export type Answer = Question & { yes: boolean; detail: string | null }
export type Health = "shared" | "talk" | "withdrawn" | "none"

/** What a client's waiver link shows. Comes from get_shared_waiver, which never includes health answers. */
export type SharedWaiver = {
  client: string
  practice: string
  logo_url: string | null
  theme: ProfileTheme
  version: number
  agreement: string
  questions: Question[]
  /** They draw their signature as well as typing their name. */
  draw: boolean
  rights: string
  party: string
  consent: string
  signed: { at: string; name: string; health: Health; agreement: string; rights: string; party: string } | null
}

/** The parts a coach can't change, as in the database (waiver_rights, waiver_party and waiver_consent). A test keeps them matching. */
export const waiverRights = (practice: string) =>
  `Nothing in this agreement limits ${practice}’s responsibility if their negligence causes injury or death, or takes away your legal rights as a consumer.`
export const waiverParty = (practice: string) =>
  `This is between you and ${practice}. It’s sent using an app called Practice, which isn’t part of this agreement and doesn’t provide or check your coaching.`
export const waiverConsent = (practice: string) =>
  `I agree to ${practice} storing the health information I’ve given here in Practice, the app they use, and using it to coach me safely. I can withdraw this at any time from this link.`

export const MAX_QUESTIONS = 30

/**
 * Where every coach starts. The questions are our own: they cover what a coach should know before training someone,
 * but aren't the PAR-Q+, which is copyrighted and has to be used whole and unchanged.
 */
export function defaultWaiver(offers: Offers): { agreement: string; questions: Question[] } {
  const training = coachesTraining(offers), nutrition = coachesNutrition(offers)
  const q = (id: string, text: string) => ({ id, text })
  return {
    questions: [
      q("heart", "Have you ever been told you have a heart condition or high blood pressure?"),
      ...(training ? [
        q("chest", "Do you ever get chest pain or tightness, resting or active?"),
        q("faint", "Have you fainted, blacked out or had bad dizzy spells in the last year?"),
      ] : []),
      q("condition", "Do you have a long-term condition, such as asthma, diabetes or epilepsy?"),
      ...(training ? [q("injury", "Do you have an injury, or a bone, joint or back problem?")] : []),
      q("medication", "Do you take any prescribed medication?"),
      q("pregnancy", "Are you pregnant, or have you given birth in the last six months?"),
      ...(nutrition ? [
        q("allergy", "Do you have any food allergies or intolerances?"),
        q("eating", "Have you ever had an eating disorder?"),
      ] : []),
      q("advice", training ? "Has a health professional told you to avoid or limit exercise?" : "Has a health professional given you advice about what you eat?"),
      q("other", "Is there anything else about your health your coach should know?"),
    ],
    agreement: [
      ...(training ? ["Exercise has risks. It can cause sore muscles, strains and other injuries and, rarely, something serious such as a heart attack. Your coach will plan your training with care, but can’t remove every risk."] : []),
      ...(nutrition ? ["Nutrition coaching is general guidance. It isn’t medical advice, and it doesn’t replace a doctor or dietitian."] : []),
      [
        "By signing, you confirm that:",
        "• what you’ve told your coach about your health is true, and you’ll tell them if it changes",
        ...(training ? ["• you’ll follow their instructions, and stop if you feel pain, dizzy or unwell"] : []),
        "• you’ll get medical advice when you need it, including before you start if you’re unsure",
        training ? "• you understand these risks and are choosing to take part" : "• you understand this and are choosing to take part",
      ].join("\n"),
    ].join("\n\n"),
  }
}

/** Health changes, so it's asked again after a year. */
const YEAR = 365 * 86_400_000

export type WaiverState = "unsigned" | "review" | "due" | "signed"

/** Where a client is with their waiver, from the last one they signed. */
export function waiverState(latest: { signed_at: string; needs_review: boolean } | null | undefined, now = new Date()): WaiverState {
  if (!latest) return "unsigned"
  if (latest.needs_review) return "review"
  return now.getTime() - new Date(latest.signed_at).getTime() > YEAR ? "due" : "signed"
}

/** What the coach sends with the link: the first time, or when it needs updating. */
export const waiverMessage = (first: string, link: string, again: boolean) =>
  again
    ? `Hi ${first}, please check your health answers and waiver are still up to date: ${link}`
    : `Hi ${first}, please fill in and sign this before we start training: ${link}`
