export type Severity = "critical" | "high" | "medium" | "low" | "info"

export interface Overview {
  summary: string
  stats: { frames: number; objects: number; events: number; alerts: number; entities: number; first: string | null; last: string | null }
  severity: Record<Severity, number>
  people: number
  vehicles: number
  source: { kind?: string; title?: string; captioner?: string; detector?: string | null; finished?: string }
  gemini: boolean
  hosted?: boolean
  timezone: string
}

export interface Suggestions {
  objects: { value: string; count: number }[]
  types: { value: string; count: number }[]
  colors: { value: string; count: number }[]
  zones: { value: string; count: number }[]
  queries: string[]
}

export interface Alert {
  alert_id: string
  rule_id: string
  severity: Severity
  ts: string
  zone: string
  message: string
  reason: string
  recommendation: string
  frame_ids: string[]
  lat: number | null
  lon: number | null
  snapshot_url: string | null
}

export interface FrameObject {
  label: string
  category: string
  action: string | null
}

export interface FrameRow {
  frame_id: string
  time: string
  clock: string
  zone: string
  lat?: number | null
  lon?: number | null
  alt?: number | null
  heading?: number | null
  caption: string
  image_url: string | null
  objects: FrameObject[]
}

export interface MapData {
  center: [number, number]
  points: { lat: number; lon: number; category: string; label: string; frame_id: string; clock: string }[]
  alerts: { lat: number; lon: number; severity: Severity; message: string }[]
  drone: [number, number][]
  geofences: { name: string; polygon: [number, number][] }[]
}

export interface RunStatus {
  running: boolean
  kind: string
  title: string
  frames: number
  alerts: number
  last: string
  error: string | null
  notes: string[]
  version: number
}

export interface LogLine {
  event_id: string
  frame_id: string
  time: string
  zone: string
  category: string
  label: string
  action: string | null
  entity_id: string
  message: string
}

export interface QueryResult {
  how: string
  frames: FrameRow[]
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail ?? `${res.status} ${res.statusText}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  overview: () => fetch("/api/overview").then((r) => json<Overview>(r)),
  alerts: () => fetch("/api/alerts").then((r) => json<Alert[]>(r)),
  frames: () => fetch("/api/frames").then((r) => json<FrameRow[]>(r)),
  logs: () => fetch("/api/logs").then((r) => json<LogLine[]>(r)),
  query: (p: { text?: string; start?: string; end?: string; object?: string }) =>
    fetch("/api/query?" + new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][])).then((r) => json<QueryResult>(r)),
  suggest: () => fetch("/api/suggest").then((r) => json<Suggestions>(r)),
  map: () => fetch("/api/map").then((r) => json<MapData>(r)),
  status: () => fetch("/api/runs/status").then((r) => json<RunStatus>(r)),
  ask: (question: string, engine: "gemini" | "offline" | "auto" = "auto") =>
    fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, engine }) }).then((r) =>
      json<{ answer: string; agent: string }>(r),
    ),
  resetAgent: () => fetch("/api/ask/reset", { method: "POST" }).then((r) => json<{ ok: boolean }>(r)),
  runSim: () => fetch("/api/runs/sim", { method: "POST" }).then((r) => json<RunStatus>(r)),
  runVideo: (form: FormData) => fetch("/api/runs/video", { method: "POST", body: form }).then((r) => json<RunStatus>(r)),
}
