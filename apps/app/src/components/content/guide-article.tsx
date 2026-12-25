import { Fragment } from "react"
import { ArrowUpRight, ChevronDown, Lightbulb, Stethoscope } from "lucide-react"
import { cn } from "@/lib/utils"
import { ARTICLES, type GuideBlock, type Sureness } from "@/lib/guide-articles"
import { guideBySlug, type GuideTopic } from "@/lib/guides"
import { GuideTool } from "./guide-tools"

/** The middle tone of each topic's covers, for the charts. */
const TONE: Record<GuideTopic, string> = { mind: "#b5687f", sleep: "#8f7fbd", food: "#6f9968", diets: "#a8873c", supplements: "#c98659", training: "#5c8dab" }

/** Text with **bold** in it, and {n} for where it comes from. */
function Rich({ text }: { text: string }) {
  return text.split("**").map((t, i) => {
    const inside = t.split(/(\{\d+\})/).map((s, j) => {
      const n = /^\{(\d+)\}$/.exec(s)?.[1]
      return n
        ? <sup key={j} className="text-[0.68em] leading-none font-normal"><a href={`#source-${n}`} aria-label={`Source ${n}`} className="pr-0.5 text-muted-foreground tabular-nums hover:text-foreground hover:underline">{n}</a></sup>
        : <Fragment key={j}>{s}</Fragment>
    })
    // Someone who needs one of these shouldn't have to copy it out.
    if (i % 2 && /^(999|111|116 123|0808 808 8000)$/.test(t)) return <a key={i} href={`tel:${t.replaceAll(" ", "")}`} className="font-semibold whitespace-nowrap text-foreground underline underline-offset-2">{t}</a>
    return i % 2 ? <strong key={i} className="font-semibold text-foreground">{inside}</strong> : <Fragment key={i}>{inside}</Fragment>
  })
}

const SURE: Record<Sureness, number> = { Strong: 4, Good: 3, Mixed: 2, Weak: 1 }

function Block({ block: b }: { block: GuideBlock }) {
  if ("p" in b) return <p><Rich text={b.p} /></p>
  if ("h" in b) return <h2 className="mt-6 text-xl font-semibold tracking-tight text-foreground">{b.h}</h2>
  if ("tool" in b) return <GuideTool tool={b.tool} />
  if ("short" in b) {
    return (
      <section className="mb-2 rounded-2xl p-5 sm:p-6" style={{ background: "color-mix(in oklab, var(--tone) 13%, transparent)" }}>
        <h2 className="text-sm font-semibold text-foreground">The short version</h2>
        <ul className="mt-3 grid gap-2.5">
          {b.short.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-[0.6em] size-2 shrink-0 rounded-full bg-(--tone)" /><span className="min-w-0"><Rich text={t} /></span></li>)}
        </ul>
      </section>
    )
  }
  if ("list" in b) {
    return (
      <ul className="grid gap-2.5">
        {b.list.map((t) => (
          <li key={t} className="flex gap-3"><span aria-hidden className="mt-[0.65em] size-1.5 shrink-0 rounded-full bg-foreground/25" /><span className="min-w-0"><Rich text={t} /></span></li>
        ))}
      </ul>
    )
  }
  if ("steps" in b) {
    return (
      <ol className="grid gap-3">
        {b.steps.map((t, i) => (
          <li key={t} className="flex gap-3"><span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-foreground tabular-nums">{i + 1}</span><span className="min-w-0"><Rich text={t} /></span></li>
        ))}
      </ol>
    )
  }
  if ("bars" in b) {
    const top = Math.max(...b.bars.rows.map(([, n]) => n))
    return (
      <figure className="my-1 rounded-xl border border-hairline p-4 sm:p-5">
        <figcaption className="text-sm font-medium text-foreground">{b.bars.title}</figcaption>
        <dl className="mt-4 grid gap-3">
          {b.bars.rows.map(([label, n, value]) => (
            <div key={label}>
              <div className="flex justify-between gap-4 text-sm leading-snug"><dt>{label}</dt><dd className="shrink-0 font-medium text-foreground tabular-nums">{value}</dd></div>
              <div aria-hidden className="mt-1.5 h-2 rounded-full bg-muted"><div className="h-full min-w-1 rounded-full bg-(--tone)" style={{ width: `${(n / top) * 100}%` }} /></div>
            </div>
          ))}
        </dl>
        {b.bars.note ? <p className="mt-4 text-[13px] leading-snug text-muted-foreground"><Rich text={b.bars.note} /></p> : null}
      </figure>
    )
  }
  if ("sure" in b) {
    return (
      <ul className="divide-y divide-hairline rounded-xl border border-hairline">
        {b.sure.map(([claim, how, why]) => (
          <li key={claim} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0 leading-snug">
              <p className="text-[15px] font-medium text-foreground">{claim}</p>
              <p className="mt-0.5 text-sm text-muted-foreground"><Rich text={why} /></p>
            </div>
            <div className="w-14 shrink-0">
              <p className="text-xs font-medium text-foreground"><span className="sr-only">Evidence: </span>{how}</p>
              <div aria-hidden className="mt-1.5 grid grid-cols-4 gap-0.5">{[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1.5 rounded-full", i <= SURE[how] ? "bg-(--tone)" : "bg-muted")} />)}</div>
            </div>
          </li>
        ))}
      </ul>
    )
  }
  if ("faq" in b) {
    return (
      <div className="divide-y divide-hairline border-y border-hairline">
        {b.faq.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 font-medium text-foreground [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
            <p className="pr-8 pb-4"><Rich text={a} /></p>
          </details>
        ))}
      </div>
    )
  }
  if ("table" in b) {
    return (
      <div className="overflow-x-auto rounded-xl border border-hairline">
        <table className="w-full text-left text-[15px] leading-snug">
          <thead><tr className="border-b border-hairline text-xs text-muted-foreground">{b.table.head.map((h, i) => <th key={i} scope="col" className="px-3.5 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-hairline">
            {b.table.rows.map((r) => <tr key={r.join()}>{r.map((c, i) => <td key={i} className={cn("px-3.5 py-2.5 align-top", !i && "font-medium text-foreground", !i && c.length < 12 && "whitespace-nowrap")}><Rich text={c} /></td>)}</tr>)}
          </tbody>
        </table>
      </div>
    )
  }
  const [Icon, text] = "tip" in b ? [Lightbulb, b.tip] : [Stethoscope, b.care]
  return (
    <p className={cn("flex gap-3 rounded-xl p-4 text-[15px] leading-relaxed", "tip" in b ? "bg-muted/70" : "mt-4 border border-hairline")}>
      <Icon className="mt-0.5 size-[18px] shrink-0 text-muted-foreground" /><span className="min-w-0"><Rich text={text} /></span>
    </p>
  )
}

/** The words of one of Practice's guides, the same for the client reading it and the coach looking before they share it. */
export function GuideArticle({ slug }: { slug: string }) {
  const guide = guideBySlug(slug), text = ARTICLES[slug]
  if (!guide || !text) return null
  return (
    <article style={{ "--tone": TONE[guide.topic] } as React.CSSProperties}>
      <div className="grid gap-4 text-[16px] leading-relaxed text-foreground/85">
        {text.blocks.map((b, i) => <Block key={i} block={b} />)}
      </div>
      <footer className="mt-10 border-t border-hairline pt-5 text-sm text-muted-foreground">
        <h2 className="font-medium text-foreground">Where this comes from</h2>
        <ol className="mt-3 grid gap-2">
          {text.sources.map((s, i) => (
            <li key={s.url} id={`source-${i + 1}`} className="flex scroll-mt-24 gap-2 rounded-sm target:bg-muted target:text-foreground">
              <span aria-hidden className="w-4 shrink-0 text-right tabular-nums">{i + 1}</span>
              <a href={s.url} target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">{s.label} <ArrowUpRight className="inline size-3.5 align-[-2px]" /></a>
            </li>
          ))}
        </ol>
        <p className="mt-5">This is general information, not medical advice. If your coach has given you different numbers, use theirs. Your GP or pharmacist can help with anything about your own health.</p>
      </footer>
    </article>
  )
}
