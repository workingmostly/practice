import type { ContentLink } from "./content"

/**
 * Practice's own guides: short things to read that any coach can send to their clients, next to whatever they add
 * themselves. They live here rather than in the database, at /g/<slug>. A coach's content library only gets a row
 * for one once they've shared it or put it in a folder (see `guideRow` in data/content), found by its provider.
 * What they say is in guide-articles.ts.
 */
export type PracticeGuide = {
  slug: string
  title: string
  /** One line, for the card and the top of the page. */
  summary: string
  topic: GuideTopic
  /** How long it takes to read. A test keeps it right. */
  minutes: number
}

export const GUIDE_TOPICS = { sleep: "Sleep and habits", mind: "Mind and mood", food: "Food", diets: "Diets", supplements: "Supplements", training: "Training" } as const
export type GuideTopic = keyof typeof GUIDE_TOPICS

export const GUIDES: PracticeGuide[] = [
  { slug: "sleep-better", topic: "sleep", title: "How to sleep better", summary: "What to fix first, when to go to bed, and what to do when you can’t drop off.", minutes: 3 },
  { slug: "habits-that-stick", topic: "sleep", title: "Habits that stick", summary: "How long habits really take, and how to come back after a bad week.", minutes: 3 },
  { slug: "managing-stress", topic: "mind", title: "Managing stress", summary: "Calm down in five minutes, and train well through a hard week.", minutes: 3 },
  { slug: "exercise-and-mood", topic: "mind", title: "Exercise and your mood", summary: "Why moving helps, how little you need, and what to do on days you can’t face it.", minutes: 3 },
  { slug: "feeling-anxious", topic: "mind", title: "When you feel anxious", summary: "A breathing circle for right now, and small steps for the long run.", minutes: 3 },
  { slug: "low-days", topic: "mind", title: "Getting through low days", summary: "Small things that help, and how to tell when it’s time to get support.", minutes: 3 },
  { slug: "body-image", topic: "mind", title: "Feeling better about your body", summary: "Clear out your feed, and find reasons to train that aren’t about looks.", minutes: 3 },
  { slug: "kinder-to-yourself", topic: "mind", title: "Being kinder to yourself", summary: "How to be fairer to yourself, and why it can help you do better.", minutes: 3 },
  { slug: "staying-connected", topic: "mind", title: "Staying connected", summary: "Why people matter for your health, and easy ways to see more of them.", minutes: 3 },
  { slug: "balanced-plate", topic: "food", title: "Build a balanced plate", summary: "Build any meal without counting, and change it to suit your goal.", minutes: 3 },
  { slug: "getting-enough-protein", topic: "food", title: "Getting enough protein", summary: "Work out how much you need, and see what it looks like in food.", minutes: 2 },
  { slug: "fibre-and-water", topic: "food", title: "Fibre and water", summary: "What 30g of fibre looks like, and how much you really need to drink.", minutes: 3 },
  { slug: "mediterranean-eating", topic: "diets", title: "Mediterranean eating", summary: "What to eat, what to swap, and why it’s good for your heart.", minutes: 3 },
  { slug: "plant-based-eating", topic: "diets", title: "Plant-based and vegan", summary: "How to get everything you need without meat, fish, eggs or dairy.", minutes: 3 },
  { slug: "vegetarian-eating", topic: "diets", title: "Eating vegetarian", summary: "Where your protein comes from, and what can run low.", minutes: 2 },
  { slug: "low-carb-eating", topic: "diets", title: "Low carb, explained", summary: "What counts as low carb, what to keep, and who should ask first.", minutes: 3 },
  { slug: "keto", topic: "diets", title: "Keto: what to know first", summary: "What it does, what it doesn’t, and who shouldn’t do it.", minutes: 3 },
  { slug: "intermittent-fasting", topic: "diets", title: "Intermittent fasting", summary: "How 16:8 and 5:2 work, how to train on them, and who should skip them.", minutes: 3 },
  { slug: "lower-cholesterol", topic: "diets", title: "Lowering your cholesterol", summary: "The swaps that matter most, and foods that bring it down.", minutes: 2 },
  { slug: "lower-blood-pressure", topic: "diets", title: "Lowering your blood pressure", summary: "Where the salt is hiding, and what to eat more of.", minutes: 2 },
  { slug: "more-iron", topic: "diets", title: "Getting more iron", summary: "Where to find it, and how to get more from what you eat.", minutes: 2 },
  { slug: "more-calcium", topic: "diets", title: "Getting more calcium", summary: "What 700mg looks like, with or without dairy.", minutes: 2 },
  { slug: "steadier-blood-sugar", topic: "diets", title: "Steadier blood sugar", summary: "Small changes that lower your risk of type 2 diabetes.", minutes: 3 },
  { slug: "low-fodmap", topic: "diets", title: "Low FODMAP for IBS", summary: "The three steps, and why to do them with a dietitian.", minutes: 3 },
  { slug: "gluten-free", topic: "diets", title: "Gluten-free and coeliac disease", summary: "Why to get tested first, and how to eat well without gluten.", minutes: 2 },
  { slug: "supplements-where-to-start", topic: "supplements", title: "Supplements: where to start", summary: "Which ones work, which don’t, and how to buy safely.", minutes: 3 },
  { slug: "creatine", topic: "supplements", title: "Creatine, explained", summary: "What to expect, how to take it, and the truth about hair and kidneys.", minutes: 3 },
  { slug: "caffeine", topic: "supplements", title: "Caffeine and training", summary: "How much to have, when to have it, and when to stop.", minutes: 3 },
  { slug: "warming-up", topic: "training", title: "Warming up properly", summary: "Ten minutes that make the rest of your session better.", minutes: 2 },
  { slug: "sore-muscles", topic: "training", title: "Sore after training?", summary: "What’s normal, what really helps, and whether to train.", minutes: 3 },
  { slug: "how-hard-should-it-feel", topic: "training", title: "How hard should it feel?", summary: "What RPE means, how close to your limit to go, and when to add weight.", minutes: 3 },
]

const BY_SLUG = new Map(GUIDES.map((g) => [g.slug, g]))
export const guideBySlug = (slug: string) => BY_SLUG.get(slug) ?? null

// ---- As content: something to share or put in a folder, like the coach's own ----

/** What `provider` is on one of these. */
export const PRACTICE = "practice"
const PREFIX = "guide:"
/** The id a guide goes by before the coach has a row for it. */
export const guideId = (slug: string) => `${PREFIX}${slug}`
export const slugOfId = (id: string) => (id.startsWith(PREFIX) ? id.slice(PREFIX.length) : null)
/** Where the coach sees a piece of content. */
export const contentHref = (id: string) => { const slug = slugOfId(id); return slug ? `/content/guides/${slug}` : `/content/${id}` }
export const guidePath = (slug: string) => `/g/${slug}`

/** The guide a saved piece of content is, by the last part of its address. */
export const guideOf = (item: Pick<ContentLink, "provider" | "url">) =>
  item.provider === PRACTICE ? guideBySlug(item.url.split("/").pop() ?? "") : null

/** A saved guide as it is now: its title may have been improved, and its address is on whichever site this is. */
export function freshGuide<T extends Pick<ContentLink, "provider" | "url" | "title" | "description" | "thumbnail_url">>(item: T, site: string): T {
  const g = guideOf(item)
  return g ? { ...item, title: g.title, description: g.summary, thumbnail_url: `/guides/${g.slug}.svg`, url: `${site}${guidePath(g.slug)}` } : item
}
