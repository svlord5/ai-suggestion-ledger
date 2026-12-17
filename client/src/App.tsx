import { LogOutIcon, PlusIcon } from "lucide-react"
import { lazy, Suspense, useEffect, useState } from "react"

import { AppSidebar } from "@/components/app-sidebar"
import { PageHeader } from "@/components/panel"
import { SuggestionDialog } from "@/components/suggestion-dialog"
import { SuggestionSheet } from "@/components/suggestion-sheet"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthProvider } from "@/context/auth"
import { useAuth } from "@/hooks/use-auth"
import { useLedgerData } from "@/hooks/use-ledger-data"
import { api, type Suggestion, type SuggestionFilters } from "@/lib/api"
import { NAV, PAGES, viewFromHash, type View } from "@/lib/navigation"
import { AuthPage } from "@/pages/auth-page"

// Each page loads on first visit. The dashboard pulls in the charting library, so the
// sign-in page and the other views don't have to download it.
const Dashboard = lazy(() => import("@/pages/dashboard").then((m) => ({ default: m.Dashboard })))
const SuggestionsPage = lazy(() => import("@/pages/suggestions").then((m) => ({ default: m.SuggestionsPage })))
const ProjectsPage = lazy(() => import("@/pages/projects").then((m) => ({ default: m.ProjectsPage })))

const ALL_PROJECTS = "all"

/** Follows the OS light/dark setting. */
function useSystemDark() {
  useEffect(() => {
    const q = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => document.documentElement.classList.toggle("dark", q.matches)
    apply()
    q.addEventListener("change", apply)
    return () => q.removeEventListener("change", apply)
  }, [])
}

export default function App() {
  useSystemDark()
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}

/** No user: sign-in page. Checking a saved token: a blank skeleton. Otherwise: the app. */
function Gate() {
  const { user, loading } = useAuth()
  if (loading) return <PageSkeleton fullScreen />
  return user ? <Shell /> : <AuthPage />
}

function PageSkeleton({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={fullScreen ? "flex min-h-screen items-center justify-center" : "space-y-4"}>
      <Skeleton className={fullScreen ? "h-8 w-48" : "h-40 w-full"} />
    </div>
  )
}

function Shell() {
  const { user, logout } = useAuth()
  const [view, setView] = useState<View>(() => viewFromHash(location.hash))
  const [scope, setScope] = useState<string>(ALL_PROJECTS)
  const [filters, setFilters] = useState<SuggestionFilters>({ page: 1 })
  const [open, setOpen] = useState<Suggestion | null>(null)
  const [dialog, setDialog] = useState<{ suggestion: Suggestion | null } | null>(null)

  const statsProject = scope === ALL_PROJECTS ? undefined : scope
  const { projects, stats, page, listLoading, error, setError, refresh } = useLedgerData(filters, statsProject)

  const go = (v: View) => {
    setView(v)
    history.replaceState(null, "", `#${v}`)
  }

  async function openById(id: string) {
    try {
      setOpen(await api.suggestion(id))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const pageInfo = PAGES[view]
  const actions = (
    <div className="flex items-center gap-2">
      {view === "dashboard" && projects && projects.length > 0 && (
        <Select value={scope} onValueChange={setScope}>
          <SelectTrigger className="h-9 w-48 bg-card" aria-label="Project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_PROJECTS}>All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p._id} value={p._id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {view !== "projects" && (
        <Button className="h-9" onClick={() => setDialog({ suggestion: null })}>
          <PlusIcon /> Log suggestion
        </Button>
      )}
    </div>
  )

  return (
    <div className="flex min-h-screen">
      <AppSidebar
        view={view}
        onNavigate={go}
        counts={{ suggestions: stats?.totals.count, projects: projects?.length }}
        user={user}
        onLogout={logout}
      />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card px-4 sm:px-8">
          <nav className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground" aria-label="Breadcrumb">
            <span className="hidden md:inline">AI Suggestion Ledger</span>
            <span className="hidden md:inline">/</span>
            <span className="truncate font-medium text-foreground">{pageInfo.title}</span>
          </nav>
          {/* On small screens the sidebar is hidden, so pages are picked here instead. */}
          <select value={view} onChange={(e) => go(e.target.value as View)} className="ml-auto h-9 rounded border bg-card px-2 text-sm md:hidden" aria-label="Page">
            {NAV.flatMap((g) => g.items).map((it) => (
              <option key={it.id} value={it.id}>
                {it.label}
              </option>
            ))}
          </select>
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={logout} aria-label="Sign out">
            <LogOutIcon />
          </Button>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8">
          <PageHeader title={pageInfo.title} description={pageInfo.description} actions={actions} />

          {error && (
            <div role="alert" className="mb-6 flex items-start justify-between gap-3 rounded border-l-4 border-l-destructive bg-card px-4 py-3 text-sm shadow-[inset_0_0_0_1px_var(--border)]">
              <span>
                <span className="font-semibold text-destructive">Error</span> {error}
              </span>
              <button onClick={() => setError("")} className="text-xs text-muted-foreground hover:text-foreground">
                Dismiss
              </button>
            </div>
          )}

          <Suspense fallback={<PageSkeleton />}>
            {view === "dashboard" && <Dashboard stats={stats} onOpen={openById} />}
            {view === "suggestions" && (
              <SuggestionsPage page={page} loading={listLoading} filters={filters} setFilters={setFilters} projects={projects ?? []} onOpen={setOpen} />
            )}
            {view === "projects" && <ProjectsPage projects={projects} onChanged={refresh} />}
          </Suspense>
        </main>
      </div>

      <SuggestionSheet
        suggestion={open}
        onClose={() => setOpen(null)}
        onEdit={(s) => setDialog({ suggestion: s })}
        onChanged={(s) => {
          setOpen(s)
          refresh()
        }}
        onDeleted={() => {
          setOpen(null)
          refresh()
        }}
      />

      <SuggestionDialog
        open={!!dialog}
        onOpenChange={(v) => !v && setDialog(null)}
        suggestion={dialog?.suggestion ?? null}
        projects={projects ?? []}
        defaultProject={filters.project ?? statsProject}
        onSaved={(s) => {
          if (dialog?.suggestion) setOpen(s)
          refresh()
        }}
      />
    </div>
  )
}
