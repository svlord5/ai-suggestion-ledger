// Form state and rules for logging or editing a suggestion. Kept free of React so it can be unit-tested.

import type { Decision, Project, Suggestion, SuggestionInput, TaskType, Tool, VerificationMethod } from "@/lib/api"

/** What the form holds. Numbers stay strings while typing, so an empty field is "" rather than 0. */
export interface SuggestionForm {
  project: string
  title: string
  tool: Tool
  taskType: TaskType
  decision: Decision
  methods: VerificationMethod[]
  notes: string
  linesSuggested: string
  linesKept: string
  prompt: string
  summary: string
  filePath: string
}

export type FieldErrors = Record<string, string>

/** Empty form for a new suggestion, or the suggestion's current values when editing. */
export function initialForm(s: Suggestion | null, projects: Project[], defaultProject?: string): SuggestionForm {
  return {
    project: s?.project._id ?? defaultProject ?? projects[0]?._id ?? "",
    title: s?.title ?? "",
    tool: s?.tool ?? "CODE0",
    taskType: s?.taskType ?? "FEATURE",
    decision: s?.decision ?? "ACCEPTED",
    methods: s?.verification.methods ?? [],
    notes: s?.verification.notes ?? "",
    linesSuggested: s ? String(s.linesSuggested) : "",
    linesKept: s ? String(s.linesKept) : "",
    prompt: s?.prompt ?? "",
    summary: s?.summary ?? "",
    filePath: s?.filePath ?? "",
  }
}

/** A rejected suggestion keeps 0 lines; when switching back from rejected, start from "kept everything". */
export function withDecision(f: SuggestionForm, decision: Decision): SuggestionForm {
  const linesKept = decision === "REJECTED" ? "0" : f.decision === "REJECTED" ? f.linesSuggested : f.linesKept
  return { ...f, decision, linesKept }
}

export function toggleMethod(f: SuggestionForm, m: VerificationMethod): SuggestionForm {
  return { ...f, methods: f.methods.includes(m) ? f.methods.filter((x) => x !== m) : [...f.methods, m] }
}

const isWholeNumber = (v: string) => v.trim() !== "" && Number.isInteger(Number(v)) && Number(v) >= 0

/**
 * The same rules the server enforces, so most mistakes are caught before the request.
 * The server still has the final say; its field errors are shown the same way.
 */
export function validateForm(f: SuggestionForm): FieldErrors {
  const errors: FieldErrors = {}
  const kept = f.decision !== "REJECTED"

  if (!f.project) errors.project = "Pick a project"
  if (!f.title.trim()) errors.title = "Title is required"
  if (kept && f.methods.length === 0) errors["verification.methods"] = "Accepted or edited code needs at least one verification method"
  if (!isWholeNumber(f.linesSuggested)) errors.linesSuggested = "Whole number, 0 or more"
  if (kept) {
    if (!isWholeNumber(f.linesKept)) errors.linesKept = "Whole number, 0 or more"
    else if (isWholeNumber(f.linesSuggested) && Number(f.linesKept) > Number(f.linesSuggested)) errors.linesKept = "Can't be more than lines suggested"
  }
  return errors
}

/** The request body. Text is trimmed and a rejected suggestion always sends 0 lines kept. */
export function toInput(f: SuggestionForm): SuggestionInput {
  return {
    project: f.project,
    title: f.title.trim(),
    tool: f.tool,
    taskType: f.taskType,
    decision: f.decision,
    verification: { methods: f.methods, notes: f.notes.trim() },
    linesSuggested: Number(f.linesSuggested),
    linesKept: f.decision === "REJECTED" ? 0 : Number(f.linesKept),
    prompt: f.prompt.trim(),
    summary: f.summary.trim(),
    filePath: f.filePath.trim(),
  }
}
