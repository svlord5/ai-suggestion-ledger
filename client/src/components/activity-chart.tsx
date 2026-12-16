import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { CATEGORY_HEX } from "@/components/map-panel"
import { Empty, Panel } from "@/components/panel"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { FrameRow } from "@/lib/api"
import { full, TZ } from "@/lib/time"

const config = {
  person: { label: "People", theme: { light: CATEGORY_HEX.person, dark: "#78a9ff" } },
  vehicle: { label: "Vehicles", theme: { light: CATEGORY_HEX.vehicle, dark: "#ff832b" } },
} satisfies ChartConfig

/** Detections per captured frame, people vs vehicles. */
export function ActivityChart({ frames }: { frames: FrameRow[] }) {
  // Short clips share one HH:MM, so label them by second instead.
  const seconds = new Set(frames.map((f) => f.clock)).size < frames.length / 2
  const data = frames.map((f) => ({
    t: seconds ? f.time.slice(11, 19) : f.clock,
    frame: f.frame_id,
    when: full(f.time),
    person: f.objects.filter((o) => o.category === "person").length,
    vehicle: f.objects.filter((o) => o.category === "vehicle").length,
  }))
  return (
    <Panel title="Activity" meta={`People and vehicles detected per frame · times in ${TZ}`}>
      {data.length === 0 ? (
        <Empty>No frames yet.</Empty>
      ) : (
        <ChartContainer config={config} className="h-[180px] w-full px-2 pt-4 pb-2">
          <BarChart data={data} barCategoryGap={2}>
            <CartesianGrid vertical={false} strokeDasharray="2 4" />
            <XAxis dataKey="t" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} className="font-mono" />
            <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} className="font-mono" />
            <ChartTooltip cursor={{ fillOpacity: 0.06 }} content={<ChartTooltipContent labelFormatter={(_, p) => `${p?.[0]?.payload.frame} · ${p?.[0]?.payload.when}`} />} />
            <Bar dataKey="person" stackId="a" fill="var(--color-person)" maxBarSize={22} />
            <Bar dataKey="vehicle" stackId="a" fill="var(--color-vehicle)" radius={[2, 2, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ChartContainer>
      )}
    </Panel>
  )
}
