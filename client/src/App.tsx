import { BellIcon, DatabaseIcon, FileTextIcon, LayoutGridIcon, MessageSquareTextIcon, ScrollTextIcon, type LucideIcon } from "lucide-react"
import { ChevronDownIcon } from "lucide-react"
import { Fragment, useCallback, useEffect, useState } from "react"

import { ActivityChart } from "@/components/activity-chart"
import { Assistant } from "@/components/assistant"
import { FrameIndex } from "@/components/frame-index"
import { IncidentSheet, IncidentsTable, LatestIncidents } from "@/components/incidents"
import { Logs } from "@/components/logs"
import { MapPanel } from "@/components/map-panel"
import { NewRunDialog } from "@/components/new-run-dialog"
import { PageHeader, Panel } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type Alert, type FrameRow, type LogLine, type MapData, type Overview, type RunStatus } from "@/lib/api"
import { full, hhmm, TZ } from "@/lib/time"
import { cn } from "@/lib/utils"

type View = "overview" | "alerts" | "logs" | "index" | "agent"

const NAV: { group: string; items: { id: View; label: string; icon: LucideIcon }[] }[] = [
  {
    group: "Monitoring",
    items: [
      { id: "overview", label: "Overview", icon: LayoutGridIcon },
      { id: "alerts", label: "Alerts", icon: BellIcon },
      { id: "logs", label: "Event log", icon: ScrollTextIcon },
    ],
  },
  {
    group: "Investigation",
    items: [
      { id: "index", label: "Frame index", icon: DatabaseIcon },
      { id: "agent", label: "Agent", icon: MessageSquareTextIcon },
    ],
  },
]

const PAGES: Record<View, { title: string; description: string }> = {
  overview: { title: "Overview", description: "Status of the current run: what was seen, where, and what needs attention." },
  alerts: { title: "Alerts", description: "Rule violations raised during the run, most severe first. Select a row for evidence and the recommended action." },
  logs: { title: "Event log", description: "Every object sighting with context, in the format “<object> spotted at <zone>, HH:MM”." },
  index: { title: "Frame index", description: "Search the frame-by-frame index by time window, object or free text. Each result carries its drone telemetry." },
  agent: { title: "Agent", description: "Ask questions about the run. The agent answers from the index and keeps context for follow-up questions." },
}

function useDark() {
  const q = window.matchMedia("(prefers-color-scheme: dark)")
  const [dark, setDark] = useState(q.matches)
  useEffect(() => {
    const on = (e: MediaQueryListEvent) => setDark(e.matches)
    q.addEventListener("change", on)
    return () => q.removeEventListener("change", on)
  }, [q])
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])
  return dark
}

function span(first: string | null, last: string | null): string {
  if (!first || !last) return "—"
  const s = (new Date(last).getTime() - new Date(first).getTime()) / 1000
  if (s >= 3600) return `${Math.round(s / 3600)} h`
  if (s >= 60) return `${Math.round(s / 60)} min`
  return `${Math.round(s)} s`
}

export default function App() {
  const dark = useDark()
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) in PAGES ? (location.hash.slice(1) as View) : "overview")
  const [overview, setOverview] = useState<Overview | null>(null)
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [frames, setFrames] = useState<FrameRow[]>([])
  const [logs, setLogs] = useState<LogLine[]>([])
  const [map, setMap] = useState<MapData | null>(null)
  const [status, setStatus] = useState<RunStatus | null>(null)
  const [open, setOpen] = useState<Alert | null>(null)
  const [error, setError] = useState("")

  const go = (v: View) => {
    setView(v)
    history.replaceState(null, "", `#${v}`)
  }

  const load = useCallback(async () => {
    try {
      const [o, a, f, m, l] = await Promise.all([api.overview(), api.alerts(), api.frames(), api.map(), api.logs()])
      setOverview(o)
      setAlerts(a)
      setFrames(f)
      setMap(m)
      setLogs(l)
      setError("")
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    load()
    api.status().then(setStatus).catch(() => {})
  }, [load])

  useEffect(() => {
    if (!status?.running) return
    const id = setInterval(async () => {
      const s = await api.status()
      setStatus(s)
      if (!s.running) load()
    }, 1000)
    return () => clearInterval(id)
  }, [status?.running, load])

  const running = !!status?.running
  const sev = overview?.severity
  const counts: Partial<Record<View, number>> = { alerts: alerts.length, logs: logs.length }
  const page = PAGES[view]

  const actions = (
    <div className="flex items-center gap-2">
      <Button variant="outline" className="h-9 rounded bg-card" asChild>
        <a href="/media/report.html" target="_blank" rel="noreferrer">
          <FileTextIcon /> Incident report
        </a>
      </Button>
      <NewRunDialog gemini={!!overview?.gemini} hosted={!!overview?.hosted} disabled={running} onStarted={() => api.status().then(setStatus)} />
    </div>
  )

  return (
    <div className="flex min-h-screen">
      {/* sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar md:flex">
        <div className="flex h-14 items-center gap-2.5 border-b px-4">
          <span className="flex size-7 items-center justify-center rounded bg-primary font-mono text-[11px] font-medium text-primary-foreground">DSA</span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Drone Security Analyst</p>
            <p className="text-[11px] text-muted-foreground">Security operations</p>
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
                  {!!counts[it.id] && <span className="ml-auto font-mono text-xs text-muted-foreground">{counts[it.id]}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      {/* main */}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card px-4 sm:px-8">
          <nav className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <span className="hidden md:inline">Drone Security Analyst</span>
            <span className="hidden md:inline">/</span>
            <span className="truncate font-medium text-foreground">{page.title}</span>
          </nav>
          <select
            value={view}
            onChange={(e) => go(e.target.value as View)}
            className="ml-auto h-9 rounded border bg-card px-2 text-sm md:hidden"
            aria-label="Page"
          >
            {NAV.flatMap((g) => g.items).map((it) => (
              <option key={it.id} value={it.id}>
                {it.label}
              </option>
            ))}
          </select>
          <div className="ml-auto hidden md:block">
            <RunIndicator overview={overview} status={status} />
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8">
          <PageHeader title={page.title} description={page.description} actions={actions} />

          {running && (
            <div className="mb-6 flex items-center gap-3 rounded border-l-4 border-l-primary bg-card px-4 py-3 text-sm shadow-[inset_0_0_0_1px_var(--border)]">
              <span className="font-semibold">Processing {status?.title}</span>
              <span className="text-muted-foreground">
                {status?.frames} frames · {status?.alerts} alerts
              </span>
              <span className="truncate text-muted-foreground">{status?.last}</span>
            </div>
          )}
          {(error || status?.error) && (
            <div className="mb-6 rounded border-l-4 border-l-destructive bg-card px-4 py-3 text-sm shadow-[inset_0_0_0_1px_var(--border)]">
              <span className="font-semibold text-destructive">Error</span> <span>{status?.error || error}</span>
            </div>
          )}

          {view === "overview" && (
            <div className="space-y-6">
              <section className="grid grid-cols-2 gap-px overflow-hidden rounded border bg-border lg:grid-cols-5">
                <Metric label="Frames analysed" value={overview?.stats.frames} />
                <Metric label="Time covered" text={overview ? span(overview.stats.first, overview.stats.last) : undefined} />
                <Metric label="People tracked" value={overview?.people} />
                <Metric label="Vehicles tracked" value={overview?.vehicles} />
                <Metric label="Alerts" value={overview?.stats.alerts} note={sev ? `${sev.critical} critical, ${sev.high} high` : undefined} className="col-span-2 lg:col-span-1" />
              </section>

              <section className="grid gap-6 lg:grid-cols-12">
                <MapPanel data={map} dark={dark} className="lg:col-span-8" />
                <div className="space-y-6 lg:col-span-4">
                  <Panel title="Summary" meta={`One sentence generated from the index · times in ${TZ}`} bodyClassName="px-4 py-4">
                    {overview ? <p className="text-sm leading-relaxed">{overview.summary}</p> : <Skeleton className="h-16" />}
                  </Panel>
                  <LatestIncidents alerts={alerts} onOpen={setOpen} onViewAll={() => go("alerts")} />
                </div>
              </section>

              <ActivityChart frames={frames} />
            </div>
          )}

          {view === "alerts" && <IncidentsTable alerts={alerts} onOpen={setOpen} />}
          {view === "logs" && <Logs logs={logs} />}
          {view === "index" && <FrameIndex version={status?.version ?? 0} />}
          {view === "agent" && <Assistant resetKey={status?.version ?? 0} gemini={!!overview?.gemini} />}
        </main>
      </div>

      <IncidentSheet alert={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function RunIndicator({ overview, status }: { overview: Overview | null; status: RunStatus | null }) {
  const src = overview?.source
  const running = !!status?.running
  const rows: [string, string][] = [
    ["Source", src?.title ?? "—"],
    ["Captioning", src?.captioner ? `${src.captioner === "sim" ? "Simulated text" : src.captioner.toUpperCase()}${src.detector ? " + YOLO tracking" : ""}` : "—"],
    ["Frames", String(overview?.stats.frames ?? "—")],
    ["Time span", overview?.stats.first && overview.stats.last ? `${hhmm(overview.stats.first)} – ${hhmm(overview.stats.last)} ${TZ}` : "—"],
    ["Finished", src?.finished ? full(src.finished) : "—"],
  ]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="inline-flex h-8 items-center gap-2 rounded border bg-card px-3 text-xs hover:bg-muted">
          <span className={cn("size-2 rounded-full", running ? "animate-pulse bg-[#f1c21b]" : "bg-[#24a148]")} />
          <span className="text-muted-foreground">{running ? "Processing" : "Current run"}</span>
          <span className="max-w-56 truncate font-medium">{running ? status?.title : (src?.title ?? "None")}</span>
          <ChevronDownIcon className="size-3.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded p-0">
        <p className="border-b px-4 py-2.5 text-sm font-semibold">Current run</p>
        <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 px-4 py-3 text-xs">
          {rows.map(([k, v]) => (
            <Fragment key={k}>
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="break-words">{v}</dd>
            </Fragment>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  )
}

function Metric({ label, value, text, note, className }: { label: string; value?: number; text?: string; note?: string; className?: string }) {
  const shown = text ?? value
  return (
    <div className={cn("space-y-2 bg-card px-4 py-4", className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      {shown === undefined ? <Skeleton className="h-8 w-16" /> : <p className="text-[28px] leading-none font-light tabular-nums">{shown}</p>}
      <p className="h-4 text-xs text-muted-foreground">{note}</p>
    </div>
  )
}
