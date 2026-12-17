import type { Decision, TaskType, Tool, VerificationMethod } from "@/lib/api"

export const TOOL_LABEL: Record<Tool, string> = {
  CODE0: "Code0",
  CLAUDE_CODE: "Claude Code",
  ANTIGRAVITY: "Antigravity",
  COPILOT: "GitHub Copilot",
  CURSOR: "Cursor",
  CHATGPT: "ChatGPT",
  OTHER: "Other",
}

export const TASK_LABEL: Record<TaskType, string> = {
  FEATURE: "Feature",
  BUG_FIX: "Bug fix",
  REFACTOR: "Refactor",
  TESTS: "Tests",
  DOCS: "Docs",
  CONFIG: "Config",
  OTHER: "Other",
}

export const DECISION_LABEL: Record<Decision, string> = {
  ACCEPTED: "Accepted",
  EDITED: "Edited",
  REJECTED: "Rejected",
}

export const METHOD_LABEL: Record<VerificationMethod, string> = {
  TESTS: "Ran tests",
  MANUAL_TESTING: "Manual testing",
  CODE_REVIEW: "Code review",
  DOCS: "Checked docs",
}

/** Chart and legend colours for each decision. */
export const DECISION_HEX: Record<Decision, string> = {
  ACCEPTED: "#24a148",
  EDITED: "#f1c21b",
  REJECTED: "#8d8d8d",
}

/** "62.5%", or "—" when the server sent null (nothing to divide by). */
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v}%`)
