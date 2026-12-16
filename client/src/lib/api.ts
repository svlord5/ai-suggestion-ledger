// ---------- types (mirror the server's models and responses) ----------

export const TOOLS = ["CODE0", "CLAUDE_CODE", "ANTIGRAVITY", "COPILOT", "CURSOR", "CHATGPT", "OTHER"] as const
export const TASK_TYPES = ["FEATURE", "BUG_FIX", "REFACTOR", "TESTS", "DOCS", "CONFIG", "OTHER"] as const
export const DECISIONS = ["ACCEPTED", "EDITED", "REJECTED"] as const
export const VERIFICATION_METHODS = ["TESTS", "MANUAL_TESTING", "CODE_REVIEW", "DOCS"] as const

export type Tool = (typeof TOOLS)[number]
export type TaskType = (typeof TASK_TYPES)[number]
export type Decision = (typeof DECISIONS)[number]
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number]

export interface User {
  _id: string
  name: string
  email: string
}

export interface Project {
  _id: string
  name: string
  description?: string
  repoUrl?: string
  suggestionCount?: number
  createdAt: string
}

export interface Suggestion {
  _id: string
  project: { _id: string; name: string }
  tool: Tool
  taskType: TaskType
  title: string
  prompt?: string
  summary?: string
  filePath?: string
  decision: Decision
  verification: { methods: VerificationMethod[]; notes?: string }
  linesSuggested: number
  linesKept: number
  causedBug: boolean
  bugNotes?: string
  bugFlaggedAt: string | null
  createdAt: string
  updatedAt: string
}

/** What the create/edit form sends. `project` is an id here, not the populated object. */
export interface SuggestionInput {
  project: string
  tool: Tool
  taskType: TaskType
  title: string
  prompt?: string
  summary?: string
  filePath?: string
  decision: Decision
  verification: { methods: VerificationMethod[]; notes?: string }
  linesSuggested: number
  linesKept: number
}

export interface Page<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface Rates {
  count: number
  accepted: number
  edited: number
  rejected: number
  bugs: number
  tested: number
  linesSuggested: number
  linesKept: number
  acceptanceRate: number | null
  editRate: number | null
  rejectionRate: number | null
  bugRate: number | null
  testedRate: number | null
  keptRatio: number | null
}

export interface Stats {
  totals: Rates
  byTool: (Rates & { key: Tool })[]
  byTaskType: (Rates & { key: TaskType })[]
  weekly: { week: string; count: number; accepted: number; edited: number; rejected: number }[]
  recentBugs: Pick<Suggestion, "_id" | "title" | "tool" | "taskType" | "bugNotes" | "bugFlaggedAt">[]
  timezone: string
}

export interface SuggestionFilters {
  project?: string
  tool?: string
  taskType?: string
  decision?: string
  causedBug?: string
  q?: string
  page?: number
  limit?: number
  sort?: string
}

// ---------- client ----------

/** Error from the API: `fields` maps a form field to its message, so forms can show it next to the input. */
export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

const TOKEN_KEY = "ledger.token"

// localStorage can throw (privacy modes, sandboxed frames), so every access is guarded.
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* the session still works until the page reloads */
    }
  },
}

/** Called on any 401 so the app can sign out (expired token, deleted account). */
let onUnauthorized: () => void = () => {}
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers["Content-Type"] = "application/json"

  let res: Response
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach the server. Is it running on port 5000?")
  }

  if (res.status === 204) return undefined as T

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const err = data?.error ?? {}
    if (res.status === 401 && token) onUnauthorized()
    throw new ApiError(res.status, err.code ?? "HTTP_ERROR", err.message ?? `${res.status} ${res.statusText}`, err.fields)
  }
  return data as T
}

function qs(params: object): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== null)
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : ""
}

export const api = {
  register: (body: { name: string; email: string; password: string }) => request<{ token: string; user: User }>("POST", "/auth/register", body),
  login: (body: { email: string; password: string }) => request<{ token: string; user: User }>("POST", "/auth/login", body),
  me: () => request<{ user: User }>("GET", "/auth/me"),

  projects: () => request<{ items: Project[] }>("GET", "/projects").then((r) => r.items),
  createProject: (body: { name: string; description?: string; repoUrl?: string }) => request<Project>("POST", "/projects", body),
  updateProject: (id: string, body: { name?: string; description?: string; repoUrl?: string }) => request<Project>("PATCH", `/projects/${id}`, body),
  deleteProject: (id: string) => request<void>("DELETE", `/projects/${id}`),

  suggestions: (filters: SuggestionFilters) => request<Page<Suggestion>>("GET", `/suggestions${qs(filters)}`),
  suggestion: (id: string) => request<Suggestion>("GET", `/suggestions/${id}`),
  createSuggestion: (body: SuggestionInput) => request<Suggestion>("POST", "/suggestions", body),
  updateSuggestion: (id: string, body: Partial<SuggestionInput>) => request<Suggestion>("PATCH", `/suggestions/${id}`, body),
  setBug: (id: string, body: { causedBug: boolean; bugNotes?: string }) => request<Suggestion>("PATCH", `/suggestions/${id}/bug`, body),
  deleteSuggestion: (id: string) => request<void>("DELETE", `/suggestions/${id}`),

  stats: (project?: string) => request<Stats>("GET", `/stats${qs({ project })}`),
}
