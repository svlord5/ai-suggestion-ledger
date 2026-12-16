import { ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"

import { Empty, Panel } from "@/components/panel"
import { BugTag, DecisionTag } from "@/components/tags"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DECISIONS, TASK_TYPES, TOOLS, type Page, type Project, type Suggestion, type SuggestionFilters } from "@/lib/api"
import { DECISION_LABEL, TASK_LABEL, TOOL_LABEL } from "@/lib/labels"
import { day } from "@/lib/time"

const ALL = "all"

export function SuggestionsPage({
  page,
  loading,
  filters,
  setFilters,
  projects,
  onOpen,
}: {
  page: Page<Suggestion> | null
  loading: boolean
  filters: SuggestionFilters
  setFilters: (f: SuggestionFilters) => void
  projects: Project[]
  onOpen: (s: Suggestion) => void
}) {
  // Search waits for a pause in typing instead of firing a request per key.
  const [q, setQ] = useState(filters.q ?? "")
  useEffect(() => {
    const id = setTimeout(() => {
      if ((filters.q ?? "") !== q.trim()) setFilters({ ...filters, q: q.trim() || undefined, page: 1 })
    }, 300)
    return () => clearTimeout(id)
  }, [q, filters, setFilters])

  const update = (key: keyof SuggestionFilters, value: string) => setFilters({ ...filters, [key]: value === ALL ? undefined : value, page: 1 })
  const active = ["project", "tool", "taskType", "decision", "causedBug", "q"].some((k) => filters[k as keyof SuggestionFilters])

  return (
    <Panel
      title="Suggestions"
      meta={page ? `${page.total} ${page.total === 1 ? "suggestion" : "suggestions"}` : "Loading…"}
      action={
        active && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("")
              setFilters({ page: 1 })
            }}
          >
            <XIcon /> Clear filters
          </Button>
        )
      }
    >
      {/* filter bar */}
      <div className="grid gap-2 border-b p-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <div className="relative sm:col-span-2">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, prompt, summary, file" className="pl-8" aria-label="Search" />
        </div>
        <Filter label="Project" value={filters.project} onChange={(v) => update("project", v)} options={projects.map((p) => [p._id, p.name])} />
        <Filter label="Tool" value={filters.tool} onChange={(v) => update("tool", v)} options={TOOLS.map((t) => [t, TOOL_LABEL[t]])} />
        <Filter label="Task" value={filters.taskType} onChange={(v) => update("taskType", v)} options={TASK_TYPES.map((t) => [t, TASK_LABEL[t]])} />
        <Filter label="Decision" value={filters.decision} onChange={(v) => update("decision", v)} options={DECISIONS.map((d) => [d, DECISION_LABEL[d]])} />
        <Filter label="Bug status" all="Any bug status" value={filters.causedBug} onChange={(v) => update("causedBug", v)} options={[["true", "Caused a bug"], ["false", "No bug"]]} />
      </div>

      {!page ? (
        <div className="space-y-2 p-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : page.items.length === 0 ? (
        <Empty>{active ? "No suggestions match these filters." : "No suggestions yet. Log the first one with the button above."}</Empty>
      ) : (
        <Table className={loading ? "opacity-60" : undefined}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28 pl-4">Decision</TableHead>
              <TableHead>Suggestion</TableHead>
              <TableHead className="hidden w-32 md:table-cell">Tool</TableHead>
              <TableHead className="hidden w-28 lg:table-cell">Task</TableHead>
              <TableHead className="hidden w-24 text-right sm:table-cell">Lines kept</TableHead>
              <TableHead className="w-28 pr-4 text-right">Logged</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((s) => (
              <TableRow key={s._id} className="cursor-pointer" onClick={() => onOpen(s)}>
                <TableCell className="pl-4">
                  <DecisionTag decision={s.decision} />
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{s.title}</span>
                    {s.causedBug && <BugTag className="shrink-0" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{s.project?.name}</span>
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{TOOL_LABEL[s.tool]}</TableCell>
                <TableCell className="hidden text-muted-foreground lg:table-cell">{TASK_LABEL[s.taskType]}</TableCell>
                <TableCell className="hidden text-right font-mono text-xs sm:table-cell">
                  {s.linesKept}/{s.linesSuggested}
                </TableCell>
                <TableCell className="pr-4 text-right text-xs text-muted-foreground">{day(s.createdAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {page && page.totalPages > 1 && (
        <div className="flex items-center justify-between border-t px-4 py-2 text-sm text-muted-foreground">
          <span>
            Page {page.page} of {page.totalPages}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page.page <= 1} onClick={() => setFilters({ ...filters, page: page.page - 1 })}>
              <ChevronLeftIcon /> Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page.page >= page.totalPages} onClick={() => setFilters({ ...filters, page: page.page + 1 })}>
              Next <ChevronRightIcon />
            </Button>
          </div>
        </div>
      )}
    </Panel>
  )
}

function Filter({ label, all, value, onChange, options }: { label: string; all?: string; value?: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value ?? ALL} onValueChange={onChange}>
      <SelectTrigger className="w-full" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all ?? `All ${label.toLowerCase()}s`}</SelectItem>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
