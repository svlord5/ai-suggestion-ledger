import { SearchIcon } from "lucide-react"
import { useMemo, useState } from "react"

import { CATEGORY_HEX } from "@/components/map-panel"
import { Empty, Panel } from "@/components/panel"
import { Input } from "@/components/ui/input"
import type { LogLine } from "@/lib/api"

/** The event log, one line per sighting, in the brief's format. */
export function Logs({ logs }: { logs: LogLine[] }) {
  const [q, setQ] = useState("")
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return n ? logs.filter((l) => `${l.message} ${l.label} ${l.zone} ${l.entity_id} ${l.frame_id}`.toLowerCase().includes(n)) : logs
  }, [logs, q])

  return (
    <Panel
      title="Events"
      meta={`${rows.length} of ${logs.length} events · times in IST`}
      action={
        <div className="relative w-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter: F150, garage, per-001" className="h-9 rounded pl-8 text-sm" />
        </div>
      }
    >
      {rows.length === 0 ? (
        <Empty>{q ? "No log lines match." : "No events yet. Start a run."}</Empty>
      ) : (
        <ol className="max-h-[calc(100vh-15rem)] overflow-y-auto py-1 font-mono text-[12.5px]">
          {rows.map((l) => (
            <li key={l.event_id} className="grid grid-cols-[5.5rem_4.5rem_4.5rem_1fr] items-baseline gap-3 px-4 py-1 hover:bg-muted/50">
              <span className="text-muted-foreground">{l.time.replace("T", " ").slice(5, 16)}</span>
              <span className="text-muted-foreground">{l.frame_id}</span>
              <span className="truncate text-muted-foreground">{l.entity_id}</span>
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="size-1.5 shrink-0 translate-y-[-1px] rounded-full" style={{ background: CATEGORY_HEX[l.category] ?? "#8b8d98" }} />
                <span className="truncate">{l.message}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
