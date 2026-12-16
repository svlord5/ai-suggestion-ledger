import { Metric } from "@/components/metric"
import { Empty, Panel } from "@/components/panel"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { WeeklyChart } from "@/components/weekly-chart"
import type { Rates, Stats } from "@/lib/api"
import { pct, TASK_LABEL, TOOL_LABEL } from "@/lib/labels"
import { ago } from "@/lib/time"

export function Dashboard({ stats, onOpen }: { stats: Stats | null; onOpen: (id: string) => void }) {
  const t = stats?.totals

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded border bg-border lg:grid-cols-5">
        <Metric label="Suggestions logged" value={t?.count} note={t ? `${t.accepted} accepted · ${t.edited} edited · ${t.rejected} rejected` : undefined} className="col-span-2 lg:col-span-1" />
        <Metric label="Accepted as-is" value={t && pct(t.acceptanceRate)} note="of all suggestions" />
        <Metric label="Needed edits" value={t && pct(t.editRate)} note="of all suggestions" />
        <Metric label="Bug rate" value={t && pct(t.bugRate)} note="of accepted + edited" />
        <Metric label="Verified by tests" value={t && pct(t.testedRate)} note="of accepted + edited" />
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <WeeklyChart weekly={stats?.weekly} />
        </div>
        <RecentBugs stats={stats} onOpen={onOpen} className="lg:col-span-4" />
      </section>

      <Breakdown title="By tool" meta="Which assistants you can trust, and for how much" rows={stats?.byTool} label={(k) => TOOL_LABEL[k as keyof typeof TOOL_LABEL]} />
      <Breakdown title="By task type" meta="Where AI help works and where it doesn't" rows={stats?.byTaskType} label={(k) => TASK_LABEL[k as keyof typeof TASK_LABEL]} />
    </div>
  )
}

function RecentBugs({ stats, onOpen, className }: { stats: Stats | null; onOpen: (id: string) => void; className?: string }) {
  const bugs = stats?.recentBugs
  return (
    <Panel title="Recently flagged bugs" meta="Suggestions that caused a bug after being kept" className={className}>
      {!bugs ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : bugs.length === 0 ? (
        <Empty>No bugs flagged. Nice.</Empty>
      ) : (
        <ul className="divide-y">
          {bugs.map((b) => (
            <li key={b._id}>
              <button onClick={() => onOpen(b._id)} className="w-full px-4 py-3 text-left hover:bg-muted/50">
                <span className="block truncate text-[13px] font-medium">{b.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {TOOL_LABEL[b.tool]} · {TASK_LABEL[b.taskType]}
                  {b.bugFlaggedAt ? ` · ${ago(b.bugFlaggedAt)}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Breakdown({ title, meta, rows, label }: { title: string; meta: string; rows: (Rates & { key: string })[] | undefined; label: (key: string) => string }) {
  return (
    <Panel title={title} meta={meta}>
      {!rows ? (
        <div className="p-4">
          <Skeleton className="h-24" />
        </div>
      ) : rows.length === 0 ? (
        <Empty>Nothing logged yet.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">{title.replace("By ", "").replace(/^./, (c) => c.toUpperCase())}</TableHead>
              <TableHead className="text-right">Logged</TableHead>
              <TableHead className="text-right">Accepted</TableHead>
              <TableHead className="text-right">Edited</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Rejected</TableHead>
              <TableHead className="text-right">Bug rate</TableHead>
              <TableHead className="hidden text-right md:table-cell">Tested</TableHead>
              <TableHead className="hidden pr-4 text-right md:table-cell">Lines kept</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.key}>
                <TableCell className="pl-4 font-medium">{label(r.key)}</TableCell>
                <TableCell className="text-right font-mono">{r.count}</TableCell>
                <TableCell className="text-right font-mono">{pct(r.acceptanceRate)}</TableCell>
                <TableCell className="text-right font-mono">{pct(r.editRate)}</TableCell>
                <TableCell className="hidden text-right font-mono sm:table-cell">{pct(r.rejectionRate)}</TableCell>
                <TableCell className={`text-right font-mono ${r.bugRate !== null && r.bugRate >= 20 ? "text-destructive" : ""}`}>{pct(r.bugRate)}</TableCell>
                <TableCell className="hidden text-right font-mono md:table-cell">{pct(r.testedRate)}</TableCell>
                <TableCell className="hidden pr-4 text-right font-mono md:table-cell">{pct(r.keptRatio)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}
