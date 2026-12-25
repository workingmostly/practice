import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArrowUpRight } from "lucide-react"
import { GuideArticle } from "@/components/content/guide-article"
import { PracticeGlyph } from "@/components/practice-glyph"
import { env } from "@/lib/env"
import { GUIDE_TOPICS, GUIDES, guideBySlug } from "@/lib/guides"

type Props = PageProps<"/g/[slug]">

export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = guideBySlug((await params).slug)
  if (!g) return {}
  // What a client sees when their coach sends the link in a message.
  return {
    metadataBase: new URL(env.siteUrl), title: g.title, description: g.summary,
    openGraph: { title: g.title, description: g.summary, type: "article", siteName: "Practice", images: [{ url: `/guides/${g.slug}.png`, width: 1200, height: 675 }] },
    twitter: { card: "summary_large_image" },
  }
}

/** One of Practice's guides, for a client to read. There's nothing private in it, so the link is the same for everyone. */
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar" />}>
      <Guide params={params} />
    </Suspense>
  )
}

async function Guide({ params }: Pick<Props, "params">) {
  const g = guideBySlug((await params).slug)
  if (!g) notFound()
  return (
    <main className="min-h-dvh bg-sidebar sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl overflow-hidden bg-background max-sm:min-h-dvh sm:rounded-3xl sm:border sm:border-hairline sm:shadow-card">
        <img src={`/guides/${g.slug}.svg`} alt="" width={1280} height={720} className="aspect-video w-full object-cover sm:aspect-[2/1]" />
        <div className="px-5 pt-7 pb-10 sm:px-10 sm:pt-9 sm:pb-12">
          <div className="flex items-center justify-between gap-4 text-sm">
            <p className="text-muted-foreground">{GUIDE_TOPICS[g.topic]} · {g.minutes} min read</p>
            <a href="https://www.ourpractice.co" target="_blank" rel="noopener" className="flex shrink-0 items-center gap-1.5 font-medium hover:underline"><PracticeGlyph className="h-3.5" /> Practice <ArrowUpRight className="size-3.5 text-muted-foreground" /></a>
          </div>
          <h1 className="mt-2 text-3xl leading-tight font-semibold tracking-tight text-balance">{g.title}</h1>
          <p className="mt-2 mb-7 text-lg leading-snug text-pretty text-muted-foreground">{g.summary}</p>
          <GuideArticle slug={g.slug} />
        </div>
      </div>
    </main>
  )
}
