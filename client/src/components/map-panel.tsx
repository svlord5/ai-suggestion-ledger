import "leaflet/dist/leaflet.css"

import { useEffect, useState } from "react"
import { CircleMarker, MapContainer, Polygon, TileLayer, Tooltip, useMap } from "react-leaflet"

import { Panel } from "@/components/panel"
import { SEVERITY_HEX } from "@/components/severity"
import type { MapData } from "@/lib/api"
import { cn } from "@/lib/utils"

/** Category colours (light theme). Dots in tables use these. */
export const CATEGORY_HEX: Record<string, string> = { person: "#0f62fe", vehicle: "#eb6200", animal: "#198038" }
/** Same hues, lifted for contrast on the dark map. */
const CATEGORY_HEX_DARK: Record<string, string> = { person: "#78a9ff", vehicle: "#ff832b", animal: "#42be65" }

type Layer = "person" | "vehicle" | "alerts" | "geofences"

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center, map.getZoom())
  }, [center, map])
  return null
}

export function MapPanel({ data, dark, className }: { data: MapData | null; dark: boolean; className?: string }) {
  const [hidden, setHidden] = useState<Set<Layer>>(new Set())
  const colors = dark ? CATEGORY_HEX_DARK : CATEGORY_HEX
  const toggle = (l: Layer) =>
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(l)) n.delete(l)
      else n.add(l)
      return n
    })

  const count = (cat: string) => data?.points.filter((p) => p.category === cat).length ?? 0
  const layers: { id: Layer; label: string; n: number; swatch: React.ReactNode }[] = [
    { id: "person", label: "People", n: count("person"), swatch: <span className="size-2.5 rounded-full" style={{ background: colors.person }} /> },
    { id: "vehicle", label: "Vehicles", n: count("vehicle"), swatch: <span className="size-2.5 rounded-full" style={{ background: colors.vehicle }} /> },
    {
      id: "alerts",
      label: "Alerts",
      n: data?.alerts.length ?? 0,
      swatch: <span className="size-2.5 rounded-full border-2 border-card ring-2" style={{ background: SEVERITY_HEX.critical, ["--tw-ring-color" as string]: SEVERITY_HEX.critical }} />,
    },
    {
      id: "geofences",
      label: "Restricted",
      n: data?.geofences.length ?? 0,
      swatch: <span className="size-2.5 rounded-[2px] border border-dashed" style={{ borderColor: SEVERITY_HEX.critical }} />,
    },
  ]

  return (
    <Panel
      title="Site map"
      meta="Click a layer to show or hide it"
      action={
        <div className="hidden shrink-0 gap-1.5 sm:flex">
          {layers.map((l) => {
            const off = hidden.has(l.id)
            return (
              <button
                key={l.id}
                onClick={() => toggle(l.id)}
                aria-pressed={!off}
                className={cn(
                  "inline-flex h-7 items-center gap-2 rounded border px-2.5 text-xs transition-colors hover:bg-muted",
                  off ? "text-muted-foreground opacity-50 line-through" : "bg-card text-foreground",
                )}
              >
                {l.swatch}
                {l.label}
                <span className="font-mono text-muted-foreground">{l.n}</span>
              </button>
            )
          })}
        </div>
      }
      className={className}
      bodyClassName={cn("map-quiet h-[420px]", dark && "map-dark")}
    >
      {data && (
        <MapContainer center={data.center} zoom={18} maxZoom={20} className="size-full" zoomControl={false}>
          <Recenter center={data.center} />
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
            maxZoom={20}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          {!hidden.has("geofences") &&
            data.geofences.map((g) => (
              <Polygon key={g.name} positions={g.polygon} pathOptions={{ color: SEVERITY_HEX.critical, weight: 1.5, fillOpacity: 0.08, dashArray: "4 3" }}>
                <Tooltip>Restricted: {g.name}</Tooltip>
              </Polygon>
            ))}
          {data.points
            .filter((p) => !hidden.has(p.category as Layer))
            .map((p, i) => (
              <CircleMarker key={i} center={[p.lat, p.lon]} radius={3.5} pathOptions={{ color: colors[p.category] ?? "#8d8d8d", weight: 0, fillOpacity: 0.9 }}>
                <Tooltip>
                  {p.label} · {p.frame_id} · {p.clock} IST
                </Tooltip>
              </CircleMarker>
            ))}
          {!hidden.has("alerts") &&
            data.alerts.map((a, i) => (
              <CircleMarker
                key={`a${i}`}
                center={[a.lat, a.lon]}
                radius={8}
                pathOptions={{ color: dark ? "#161616" : "#ffffff", weight: 2, fillColor: SEVERITY_HEX[a.severity], fillOpacity: 1 }}
              >
                <Tooltip>{a.message} IST</Tooltip>
              </CircleMarker>
            ))}
        </MapContainer>
      )}
    </Panel>
  )
}
