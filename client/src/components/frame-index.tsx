import { BoxIcon, LoaderCircleIcon, SearchIcon, XIcon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { Autocomplete, type SuggestionGroup } from "@/components/autocomplete"
import { CATEGORY_HEX } from "@/components/map-panel"
import { Empty, Panel } from "@/components/panel"
import { TimeRange } from "@/components/time-range"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { api, type FrameRow, type QueryResult, type Suggestions } from "@/lib/api"
import { full, TZ } from "@/lib/time"

type Q = { text: string; object: string; start: string; end: string }
const EMPTY: Q = { text: "", object: "", start: "", end: "" }

const SAVED: { label: string; q: Partial<Q> }[] = [
  { label: "All truck events", q: { text: "show all truck events" } },
  { label: "People at night", q: { object: "person", start: "22:00", end: "05:00" } },
  { label: "Blue Ford F150", q: { object: "blue ford f150" } },
  { label: "Suspicious activity near gate", q: { text: "suspicious activity near gate" } },
]

function counts(f: FrameRow) {
  const m = new Map<string, { label: string; category: string; n: number }>()
  for (const o of f.objects) {
    const e = m.get(o.label) ?? { label: o.label, category: o.category, n: 0 }
    e.n += 1
    m.set(o.label, e)
  }
  return [...m.values()].sort((a, b) => b.n - a.n)
}

/** Query the frame-by-frame index by time window, object and/or free text. */
export function FrameIndex({ version }: { version: number }) {
  const [q, setQ] = useState<Q>(EMPTY)
  const [res, setRes] = useState<QueryResult | null>(null)
  const [sug, setSug] = useState<Suggestions | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function run(p: Q = q) {
    setBusy(true)
    setError("")
    try {
      setRes(await api.query(p))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    run(EMPTY)
    api.suggest().then(setSug).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])

  const textGroups: SuggestionGroup[] = useMemo(
    () => [
      { heading: "Suggested searches", items: (sug?.queries ?? []).map((v) => ({ value: v })) },
      { heading: "Tracked objects", items: (sug?.objects ?? []).map((o) => ({ value: o.value, hint: `${o.count}` })) },
      { heading: "Zones", items: (sug?.zones ?? []).map((z) => ({ value: z.value, hint: `${z.count}` })) },
    ],
    [sug],
  )
  const objectGroups: SuggestionGroup[] = useMemo(
    () => [
      { heading: "Tracked objects", items: (sug?.objects ?? []).map((o) => ({ value: o.value, hint: `${o.count}` })) },
      { heading: "Types", items: (sug?.types ?? []).map((t) => ({ value: t.value, hint: `${t.count}` })) },
      { heading: "Colours", items: (sug?.colors ?? []).map((c) => ({ value: `${c.value} vehicle`, hint: `${c.count}` })) },
    ],
    [sug],
  )

  const set = (patch: Partial<Q>) => setQ((x) => ({ ...x, ...patch }))
  const active = q.text || q.object || q.start || q.end

  return (
    <div className="space-y-6">
      <Panel title="Search" meta="Combine any of the fields. Results match all of them." bodyClassName="space-y-4 p-4">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            run()
          }}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-text" className="text-xs text-muted-foreground">Free text or meaning</Label>
              <Autocomplete
                id="q-text"
                value={q.text}
                onChange={(v) => set({ text: v })}
                onSubmit={(v) => run({ ...q, text: v })}
                groups={textGroups}
                placeholder="e.g. show all truck events"
                icon={<SearchIcon className="size-4" />}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-object" className="text-xs text-muted-foreground">Object</Label>
              <Autocomplete
                id="q-object"
                value={q.object}
                onChange={(v) => set({ object: v })}
                onSubmit={(v) => run({ ...q, object: v })}
                groups={objectGroups}
                placeholder="e.g. person, blue Ford F150"
                icon={<BoxIcon className="size-4" />}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Time window ({TZ})</p>
              <TimeRange start={q.start} end={q.end} onChange={(start, end) => set({ start, end })} />
            </div>
            <div className="flex gap-2 pb-5">
              {active && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 rounded"
                  onClick={() => {
                    setQ(EMPTY)
                    run(EMPTY)
                  }}
                >
                  <XIcon /> Clear
                </Button>
              )}
              <Button type="submit" className="h-10 rounded px-8" disabled={busy}>
                {busy ? <LoaderCircleIcon className="animate-spin" /> : <SearchIcon />} Search
              </Button>
            </div>
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="text-xs text-muted-foreground">Saved searches</span>
          {SAVED.map((s) => (
            <Button
              key={s.label}
              variant="outline"
              size="sm"
              className="h-7 rounded bg-card font-normal"
              onClick={() => {
                const p = { ...EMPTY, ...s.q }
                setQ(p)
                run(p)
              }}
            >
              {s.label}
            </Button>
          ))}
        </div>
      </Panel>

      <Panel title="Results" meta={res ? `${res.frames.length} frames · ${res.how}` : undefined}>
        {error ? (
          <p className="px-4 py-3 text-sm text-destructive">{error}</p>
        ) : !res || res.frames.length === 0 ? (
          <Empty>{res ? "No frames match." : "Searching…"}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-24 pl-4">Time ({TZ})</TableHead>
                <TableHead className="w-24">Frame</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="hidden w-48 xl:table-cell">Telemetry</TableHead>
                <TableHead className="hidden w-[30%] pr-4 lg:table-cell">Objects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {res.frames.map((f) => {
                const c = counts(f)
                return (
                  <TableRow key={f.frame_id} className="align-top">
                    <TableCell className="pl-4 font-mono text-xs text-muted-foreground">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>{f.clock}</span>
                        </TooltipTrigger>
                        <TooltipContent>{full(f.time)}</TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{f.frame_id}</TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="flex gap-3">
                        {f.image_url && <img src={f.image_url} alt="" className="h-10 w-16 shrink-0 rounded object-cover" />}
                        <div className="min-w-0">
                          <p className="leading-snug">{f.caption.replace(/\s*\[YOLO:.*\]$/, "")}</p>
                          <p className="text-xs capitalize text-muted-foreground">{f.zone.replace(/_/g, " ")}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden font-mono text-[11px] leading-5 text-muted-foreground xl:table-cell">
                      {f.lat != null && f.lon != null && (
                        <>
                          {f.lat.toFixed(5)}, {f.lon.toFixed(5)}
                          <br />
                          alt {Math.round(f.alt ?? 0)} m · hdg {Math.round(f.heading ?? 0)}°
                        </>
                      )}
                    </TableCell>
                    <TableCell className="hidden whitespace-normal pr-4 lg:table-cell">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {c.slice(0, 4).map((o) => (
                          <span key={o.label} className="inline-flex items-center gap-1.5">
                            <span className="size-1.5 rounded-full" style={{ background: CATEGORY_HEX[o.category] ?? "#8b8d98" }} />
                            <span className="font-mono text-muted-foreground">{o.n}</span>
                            {o.label}
                          </span>
                        ))}
                        {c.length > 4 && <span className="text-muted-foreground">+{c.length - 4}</span>}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
    </div>
  )
}
