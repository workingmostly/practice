import { PlanGateHost } from "@/components/plan/plan-gate"
import { FeedbackHost } from "@/components/feedback/feedback-dialog"
import { NotifyPromptServer } from "@/components/notifications/notify-prompt-server"
import { Suspense } from "react"
import { getPlan } from "@/lib/data/plan"
import { LAYOUT_HINTS_SCRIPT } from "@/lib/layout-hints"
import { getNavMeta, getOffers, hasAiApp } from "@/lib/nav-meta"
import { CommandPalette } from "@/components/shell/command-palette"
import { FeatureCard } from "@/components/shell/feature-card"
import { InstallGuideHost } from "@/components/install/install-guide"
import { IosAppHost } from "@/components/install/ios-app"
import { MobileTabBar, MobileTopBar } from "@/components/shell/mobile-nav"
import { NavLinks } from "@/components/shell/nav-links"
import { PaletteProvider } from "@/components/shell/palette-context"
import { SearchButton } from "@/components/shell/search-button"
import { SidebarFrame } from "@/components/shell/sidebar-frame"
import { AppTheme } from "@/components/theme-provider"
import { WorkspaceMenuServer, WorkspaceMenuSkeleton } from "@/components/shell/workspace-menu-server"

/**
 * The app frame: the sidebar sits on the paper background and each page lives in a
 * white pane laid over it, its corners rounded like a macOS window's (16px). Only the
 * business name and the sidebar counts wait on the session; the frame itself renders
 * straight away.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  const meta = getNavMeta()
  const offers = getOffers()
  const aiApp = hasAiApp()
  const onPro = getPlan().then((p) => p.live)

  return (
    <AppTheme><PaletteProvider>
      <script dangerouslySetInnerHTML={{ __html: LAYOUT_HINTS_SCRIPT }} />
      <div className="flex h-dvh overflow-hidden bg-sidebar">
        <SidebarFrame
          menu={
            <Suspense fallback={<WorkspaceMenuSkeleton />}>
              <WorkspaceMenuServer />
            </Suspense>
          }
          search={<SearchButton />}
          nav={<NavLinks meta={meta} offers={offers} />}
          feature={<Suspense fallback={null}><FeatureCard skip={aiApp.then((on) => (on ? ["ai-assistants"] : []))} onPro={onPro} /></Suspense>}
        />

        <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
          <MobileTopBar
            menu={
              <Suspense fallback={<WorkspaceMenuSkeleton />}>
                <WorkspaceMenuServer />
              </Suspense>
            }
          />
          <main
            id="main"
            className="relative min-h-0 flex-1 overflow-y-auto bg-background pb-[calc(64px+env(safe-area-inset-bottom))] md:rounded-[16px] md:pb-0 md:shadow-pane"
          >
            {children}
          </main>
        </div>

        <MobileTabBar meta={meta} offers={offers} />
        <Suspense fallback={null}>
          <CommandPalette offers={offers} />
        </Suspense>
        <InstallGuideHost />
        <IosAppHost />
        <FeedbackHost />
        <PlanGateHost />
        <Suspense fallback={null}><NotifyPromptServer /></Suspense>
      </div>
    </PaletteProvider></AppTheme>
  )
}
