import { FolderGit2Icon, LayoutGridIcon, ListChecksIcon, LogOutIcon, PlusIcon, type LucideIcon } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

import { PageHeader } from "@/components/panel"
import { SuggestionDialog } from "@/components/suggestion-dialog"
import { SuggestionSheet } from "@/components/suggestion-sheet"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthProvider, useAuth } from "@/context/auth"
import { api, type Page, type Project, type Stats, type Suggestion, type SuggestionFilters } from "@/lib/api"
import { cn } from "@/lib/utils"
import { AuthPage } from "@/pages/auth-page"
import { Dashboard } from "@/pages/dashboard"
import { ProjectsPage } from "@/pages/projects"
import { SuggestionsPage } from "@/pages/suggestions"

type View = "dashboard" | "suggestions" | "projects"

const NAV: { group: string; items: { id: View; label: string; icon: LucideIcon }[] }[] = [
  {
    group: "Ledger",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutGridIcon },
      { id: "suggestions", label: "Suggestions", icon: ListChecksIcon },
    ],
  },
  { group: "Setup", items: [{ id: "projects", label: "Projects", icon: FolderGit2Icon }] },
]

const PAGES: Record<View, { title: string; description: string }> = {
  dashboard: {
    title: "Dashboard",
    description: "How often AI suggestions are accepted, how much they need editing, how they were verified, and how many later caused bugs.",
  },
  suggestions: { title: "Suggestions", description: "Every AI suggestion you've logged. Select a row to see the details, edit it, or flag it as having caused a bug." },
  projects: { title: "Projects", description: "The codebases your suggestions belong to. Deleting a project deletes its suggestions." },
}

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
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Skeleton className="h-8 w-48" />
      </div>
    )
  }
  return user ? <Shell /> : <AuthPage />
}

function viewFromHash(): View {
  const v = location.hash.slice(1)
  return v in PAGES ? (v as View) : "dashboard"
}

function Shell() {
  const { user, logout } = useAuth()
  const [view, setView] = useState<View>(viewFromHash)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [scope, setScope] = useState<string>(ALL_PROJECTS)
  const [stats, setStats] = useState<Stats | null>(null)
  const [filters, setFilters] = useState<SuggestionFilters>({ page: 1 })
  const [page, setPage] = useState<Page<Suggestion> | null>(null)
  const [listLoading, setListLoading] = useState(false)
  const [open, setOpen] = useState<Suggestion | null>(null)
  const [dialog, setDialog] = useState<{ suggestion: Suggestion | null } | null>(null)
  const [error, setError] = useState("")
  const [version, setVersion] = useState(0) // bump to refetch after any write

  const go = (v: View) => {
    setView(v)
    history.replaceState(null, "", `#${v}`)
  }
  const refresh = useCallback(() => setVersion((n) => n + 1), [])
  const fail = (e: unknown) => setError((e as Error).message)

  useEffect(() => {
    api.projects().then(setProjects).catch(fail)
  }, [version])

  const project = scope === ALL_PROJECTS ? undefined : scope
  useEffect(() => {
    api.stats(project).then(setStats).catch(fail)
  }, [project, version])

  useEffect(() => {
    setListLoading(true)
    api
      .suggestions(filters)
      .then((p) => {
        setPage(p)
        setError("")
      })
      .catch(fail)
      .finally(() => setListLoading(false))
  }, [filters, version])

  async function openById(id: string) {
    try {
      setOpen(await api.suggestion(id))
    } catch (e) {
      fail(e)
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
      {/* sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar md:flex">
        <div className="flex h-14 items-center gap-2.5 border-b px-4">
          <span className="flex size-7 items-center justify-center rounded bg-primary font-mono text-[11px] font-medium text-primary-foreground">ASL</span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">AI Suggestion Ledger</p>
            <p className="text-[11px] text-muted-foreground">Trust, but verify</p>
          </div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
          {NAV.map((g) => (
            <div key={g.group}>
              <p className="px-3 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{g.group}</p>
              {g.items.map((it) => (
                <button
                  key={it.id}
                  onClick={() => go(it.id)}
                  className={cn(
                    "relative flex h-9 w-full items-center gap-3 rounded-sm px-3 text-sm text-foreground/80 hover:bg-accent hover:text-foreground",
                    view === it.id && "bg-[var(--selected)] font-medium text-foreground before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-full before:bg-primary",
                  )}
                >
                  <it.icon className="size-4 text-muted-foreground" />
                  {it.label}
                  {it.id === "suggestions" && stats && <span className="ml-auto font-mono text-xs text-muted-foreground">{stats.totals.count}</span>}
                  {it.id === "projects" && projects && <span className="ml-auto font-mono text-xs text-muted-foreground">{projects.length}</span>}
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
          <Button variant="ghost" size="icon-sm" onClick={logout} aria-label="Sign out" title="Sign out">
            <LogOutIcon />
          </Button>
        </div>
      </aside>

      {/* main */}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card px-4 sm:px-8">
          <nav className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <span className="hidden md:inline">AI Suggestion Ledger</span>
            <span className="hidden md:inline">/</span>
            <span className="truncate font-medium text-foreground">{pageInfo.title}</span>
          </nav>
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
            <div className="mb-6 flex items-start justify-between gap-3 rounded border-l-4 border-l-destructive bg-card px-4 py-3 text-sm shadow-[inset_0_0_0_1px_var(--border)]">
              <span>
                <span className="font-semibold text-destructive">Error</span> {error}
              </span>
              <button onClick={() => setError("")} className="text-xs text-muted-foreground hover:text-foreground">
                Dismiss
              </button>
            </div>
          )}

          {view === "dashboard" && <Dashboard stats={stats} onOpen={openById} />}
          {view === "suggestions" && (
            <SuggestionsPage page={page} loading={listLoading} filters={filters} setFilters={setFilters} projects={projects ?? []} onOpen={setOpen} />
          )}
          {view === "projects" && <ProjectsPage projects={projects} onChanged={refresh} />}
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
        defaultProject={filters.project ?? project}
        onSaved={(s) => {
          if (dialog?.suggestion) setOpen(s)
          refresh()
        }}
      />
    </div>
  )
}
