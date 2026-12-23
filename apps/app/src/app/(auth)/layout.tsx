import Link from "next/link"
import { PracticeLogo } from "@practice/brand/logo"
import { AppTheme } from "@/components/theme-provider"

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <AppTheme><div className="flex min-h-dvh flex-col bg-sidebar">
      <header className="flex h-16 items-center px-6">
        <Link href="https://ourpractice.co" className="flex items-center gap-2 text-[17px] font-medium tracking-tight text-foreground">
          <PracticeLogo className="h-[18px] w-auto" />
          Practice
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-[8vh] pb-16 sm:items-center sm:pt-0">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
      <footer className="flex justify-center gap-5 px-6 pb-6 text-xs text-muted-foreground">
        <a href="https://ourpractice.co/terms.html" className="hover:text-foreground">Terms</a>
        <a href="https://ourpractice.co/privacy.html" className="hover:text-foreground">Privacy</a>
      </footer>
    </div></AppTheme>
  )
}
