import { LogOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { User } from "@/lib/api"
import { NAV, type View } from "@/lib/navigation"
import { cn } from "@/lib/utils"

/** Left navigation with counts, plus the signed-in user and sign out. Hidden below the md breakpoint. */
export function AppSidebar({
  view,
  onNavigate,
  counts,
  user,
  onLogout,
}: {
  view: View
  onNavigate: (v: View) => void
  counts: Partial<Record<View, number>>
  user: User | null
  onLogout: () => void
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar md:flex">
      <div className="flex h-14 items-center gap-2.5 border-b px-4">
        <span className="flex size-7 items-center justify-center rounded bg-primary font-mono text-[11px] font-medium text-primary-foreground">ASL</span>
        <div className="leading-tight">
          <p className="text-sm font-semibold">AI Suggestion Ledger</p>
          <p className="text-[11px] text-muted-foreground">Trust, but verify</p>
        </div>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4" aria-label="Main">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="px-3 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{g.group}</p>
            {g.items.map((it) => (
              <button
                key={it.id}
                onClick={() => onNavigate(it.id)}
                aria-current={view === it.id ? "page" : undefined}
                className={cn(
                  "relative flex h-9 w-full items-center gap-3 rounded-sm px-3 text-sm text-foreground/80 hover:bg-accent hover:text-foreground",
                  view === it.id && "bg-[var(--selected)] font-medium text-foreground before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-full before:bg-primary",
                )}
              >
                <it.icon className="size-4 text-muted-foreground" />
                {it.label}
                {counts[it.id] !== undefined && <span className="ml-auto font-mono text-xs text-muted-foreground">{counts[it.id]}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t px-4 py-3">
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium">{user?.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onLogout} aria-label="Sign out" title="Sign out">
          <LogOutIcon />
        </Button>
      </div>
    </aside>
  )
}
