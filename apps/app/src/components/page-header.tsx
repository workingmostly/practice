import { Fragment } from "react"
import Link from "next/link"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { cn } from "@/lib/utils"

export type Crumb = { label: string; href: string }

/** The bar at the top of every page inside the pane: title on the left, actions on the right. */
/**
 * `crumbs` are the pages above this one, e.g. [{ label: "Clients", href: "/clients" }]; they show before
 * the title as a trail back, and the title is the current page at the end of it.
 */
export function PageHeader({
  title, badge, crumbs, description, actions, children, className,
}: { title: React.ReactNode; /** Beside the title. */ badge?: React.ReactNode; crumbs?: Crumb[]; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("sticky top-0 z-20 border-b border-hairline bg-background", className)}>
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <div className="min-w-0 flex-1">
          {crumbs?.length ? (
            <Breadcrumb>
              <BreadcrumbList className="flex-nowrap text-[17px]">
                {/* On phones only the nearest parent shows, so the page's own name has room. */}
                {crumbs.map((c, i) => {
                  const far = i < crumbs.length - 1 ? "hidden sm:inline-flex" : ""
                  return (
                    <Fragment key={c.href}>
                      <BreadcrumbItem className={cn("shrink-0", far)}>
                        <BreadcrumbLink asChild className="font-medium tracking-tight text-muted-foreground"><Link href={c.href}>{c.label}</Link></BreadcrumbLink>
                      </BreadcrumbItem>
                      <BreadcrumbSeparator className={far} />
                    </Fragment>
                  )
                })}
                <BreadcrumbItem className="min-w-0" aria-current="page">
                  <h1 className="truncate text-[17px] font-semibold tracking-tight text-foreground">{title}</h1>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          ) : (
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-[17px] font-semibold tracking-tight">{title}</h1>
              {badge}
            </div>
          )}
          {description ? <p className="truncate text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </header>
  )
}

export function PageBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("px-4 py-5 sm:px-6 sm:py-6", className)}>{children}</div>
}

/** A placeholder for a page title that's still loading (inline, so it can sit in the heading). */
export function TitleSkeleton() {
  return <span className="inline-block h-5 w-32 animate-pulse rounded-md bg-muted align-middle" />
}
