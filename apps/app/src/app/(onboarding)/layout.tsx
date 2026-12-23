import { AppTheme } from "@/components/theme-provider"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppTheme>{children}</AppTheme>
}
