import { ClockIcon } from "lucide-react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TZ } from "@/lib/time"
import { cn } from "@/lib/utils"

const PRESETS: { id: string; label: string; start: string; end: string }[] = [
  { id: "any", label: "Any time", start: "", end: "" },
  { id: "night", label: "Night", start: "22:00", end: "05:00" },
  { id: "morning", label: "Morning", start: "05:00", end: "12:00" },
  { id: "afternoon", label: "Afternoon", start: "12:00", end: "17:00" },
  { id: "evening", label: "Evening", start: "17:00", end: "22:00" },
]

/** Clock-time window with presets. A window like 22:00 → 05:00 wraps midnight. */
export function TimeRange({
  start,
  end,
  onChange,
}: {
  start: string
  end: string
  onChange: (start: string, end: string) => void
}) {
  const preset = PRESETS.find((p) => p.start === start && p.end === end)?.id ?? "custom"
  const wraps = !!start && !!end && start > end

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={preset}
          onValueChange={(v) => {
            const p = PRESETS.find((x) => x.id === v)
            if (p) onChange(p.start, p.end)
            else onChange(start || "00:00", end || "23:59")
          }}
        >
          <SelectTrigger className="h-10! w-36 rounded bg-card">
            <ClockIcon className="text-muted-foreground" />
            <SelectValue>{PRESETS.find((p) => p.id === preset)?.label ?? "Custom"}</SelectValue>
          </SelectTrigger>
          <SelectContent className="rounded">
            {PRESETS.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
                {p.start && <span className="ml-auto pl-3 font-mono text-xs text-muted-foreground">{p.start}–{p.end}</span>}
              </SelectItem>
            ))}
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
        <TimeInput label="From" value={start} onChange={(v) => onChange(v, end || "23:59")} />
        <span className="text-muted-foreground">–</span>
        <TimeInput label="To" value={end} onChange={(v) => onChange(start || "00:00", v)} />
        <span className="text-xs text-muted-foreground">{TZ}</span>
      </div>
      <p className={cn("h-4 text-xs text-muted-foreground", !wraps && "invisible")}>Crosses midnight: matches {start}–24:00 and 00:00–{end}.</p>
    </div>
  )
}

function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <input
        type="time"
        step={60}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-[8.75rem] rounded border border-input bg-card px-3 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 [&::-webkit-calendar-picker-indicator]:opacity-60 dark:[color-scheme:dark]"
      />
    </label>
  )
}
