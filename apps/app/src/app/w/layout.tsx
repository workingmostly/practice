import { ClientTheme } from "@/components/theme-provider"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ClientTheme>{children}</ClientTheme>
}
