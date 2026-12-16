import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** One KPI tile. Place several in a grid with gap-px and bg-border to get hairline dividers. */
export function Metric({ label, value, note, className }: { label: string; value?: string | number; note?: string; className?: string }) {
  return (
    <div className={cn("space-y-2 bg-card px-4 py-4", className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      {value === undefined ? <Skeleton className="h-8 w-16" /> : <p className="text-[28px] leading-none font-light tabular-nums">{value}</p>}
      <p className="h-4 truncate text-xs text-muted-foreground">{note}</p>
    </div>
  )
}
