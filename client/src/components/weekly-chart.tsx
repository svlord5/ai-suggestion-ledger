import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { Empty, Panel } from "@/components/panel"
import { DECISION_HEX } from "@/components/tags"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { Stats } from "@/lib/api"
import { week } from "@/lib/time"

const config = {
  accepted: { label: "Accepted", color: DECISION_HEX.ACCEPTED },
  edited: { label: "Edited", color: DECISION_HEX.EDITED },
  rejected: { label: "Rejected", color: DECISION_HEX.REJECTED },
} satisfies ChartConfig

/** Suggestions per week, stacked by decision. Empty weeks arrive from the API as zeros, so there are no gaps. */
export function WeeklyChart({ weekly }: { weekly: Stats["weekly"] | undefined }) {
  const data = (weekly ?? []).map((w) => ({ ...w, label: week(w.week) }))
  return (
    <Panel title="Suggestions per week" meta="Stacked by decision · weeks start Monday">
      {weekly && data.length === 0 ? (
        <Empty>No suggestions yet.</Empty>
      ) : (
        <ChartContainer config={config} className="h-[220px] w-full px-2 pt-4 pb-2">
          <BarChart data={data} barCategoryGap={6}>
            <CartesianGrid vertical={false} strokeDasharray="2 4" />
            {/* recharts 3.8 renders tick labels outside .recharts-cartesian-axis-tick, so ChartContainer's tick rule misses them
                and they fall back to fill="#666" (unreadable in dark mode). The class goes on the tick <text> itself. */}
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} tick={{ className: "fill-muted-foreground" }} />
            <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} className="font-mono" tick={{ className: "fill-muted-foreground" }} />
            <ChartTooltip cursor={{ fillOpacity: 0.06 }} content={<ChartTooltipContent labelFormatter={(l) => `Week of ${l}`} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="accepted" stackId="a" fill="var(--color-accepted)" maxBarSize={36} />
            <Bar dataKey="edited" stackId="a" fill="var(--color-edited)" maxBarSize={36} />
            <Bar dataKey="rejected" stackId="a" fill="var(--color-rejected)" radius={[2, 2, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ChartContainer>
      )}
    </Panel>
  )
}
