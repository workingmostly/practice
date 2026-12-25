import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { createClient as createSupabase } from "@supabase/supabase-js"
import { ExternalLink } from "lucide-react"
import { ContentThumb } from "@/components/content/content-thumb"
import { openLabel, type ContentLink } from "@/lib/content"
import { env } from "@/lib/env"
import { freshGuide } from "@/lib/guides"
import type { Database } from "@/lib/supabase/types"

type Shared = {
  client: string
  practice: { name: string; logo_url: string | null; accent: string }
  folder: { name: string; description: string | null }
  items: ContentLink[]
}

export const metadata: Metadata = { title: "Shared with you", robots: { index: false, follow: false }, referrer: "no-referrer" }

/** A folder a coach has shared with a client. Whoever has the link can see what's in it; nothing else. */
export default function Page({ params }: PageProps<"/f/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar" />}>
      <Folder params={params} />
    </Suspense>
  )
}

async function Folder({ params }: Pick<PageProps<"/f/[token]">, "params">) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/.test(token)) notFound()
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
  const { data } = await supabase.rpc("get_shared_folder", { p_token: token })
  const s = data as Shared | null
  if (!s) notFound()
  return (
    <main className="min-h-dvh bg-sidebar">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          {s.practice.logo_url ? <img src={s.practice.logo_url} alt="" className="size-8 rounded-full object-cover" /> : null}
          <span>{s.practice.name} shared this with {s.client || "you"}</span>
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{s.folder.name}</h1>
        {s.folder.description ? <p className="mt-1.5 whitespace-pre-line text-muted-foreground">{s.folder.description}</p> : null}
        {s.items.length ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {s.items.map((saved) => freshGuide(saved, env.siteUrl)).map((i) => (
              <li key={i.id}>
                <a href={i.url} target="_blank" rel="noreferrer" className="block h-full overflow-hidden rounded-xl border border-hairline bg-background transition-shadow hover:shadow-card">
                  <ContentThumb item={i} />
                  <span className="block p-3.5">
                    <span className="line-clamp-2 font-medium">{i.title}</span>
                    <span className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">{openLabel(i)} <ExternalLink className="size-3.5" /></span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="mt-6 text-sm text-muted-foreground">There&apos;s nothing in here yet.</p>}
      </div>
    </main>
  )
}
