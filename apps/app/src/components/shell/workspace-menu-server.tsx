import { Skeleton } from "@/components/ui/skeleton"
import { getUser, getWorkspace } from "@/lib/dal"
import { isPlatformAdmin } from "@/lib/data/admin"
import { getPlan } from "@/lib/data/plan"
import { WorkspaceMenu } from "./workspace-menu"

export async function WorkspaceMenuServer({ compact = false }: { compact?: boolean }) {
  const [ws, user, admin, plan] = await Promise.all([getWorkspace(), getUser(), isPlatformAdmin(), getPlan()])
  return (
    <WorkspaceMenu
      compact={compact}
      ws={{ name: ws.name, handle: ws.handle, logoUrl: ws.logo_url, published: ws.profile_published }}
      user={{ email: user.email, name: user.name }}
      admin={admin}
      pro={plan.live}
      founder={ws.founder}
    />
  )
}

export function WorkspaceMenuSkeleton() {
  return (
    <div className="flex items-center gap-2.5 p-1.5">
      <Skeleton className="size-8 rounded-[9px]" />
      <Skeleton className="h-4 flex-1" />
    </div>
  )
}
