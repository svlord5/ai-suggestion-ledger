import type { Project, Rates, Stats, Suggestion } from "@/lib/api"

export const project: Project = { _id: "p1", name: "Ledger", createdAt: "2026-12-01T10:00:00.000Z" }

export function makeSuggestion(overrides: Partial<Suggestion> = {}): Suggestion {
  return {
    _id: "s1",
    project: { _id: "p1", name: "Ledger" },
    tool: "CODE0",
    taskType: "FEATURE",
    title: "Add pagination",
    decision: "ACCEPTED",
    verification: { methods: ["TESTS"], notes: "" },
    linesSuggested: 20,
    linesKept: 20,
    causedBug: false,
    bugFlaggedAt: null,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...overrides,
  }
}

const zeroRates: Rates = {
  count: 0,
  accepted: 0,
  edited: 0,
  rejected: 0,
  bugs: 0,
  tested: 0,
  linesSuggested: 0,
  linesKept: 0,
  acceptanceRate: null,
  editRate: null,
  rejectionRate: null,
  bugRate: null,
  testedRate: null,
  keptRatio: null,
}

export function makeStats(overrides: Partial<Stats> = {}): Stats {
  return { totals: zeroRates, byTool: [], byTaskType: [], weekly: [], recentBugs: [], timezone: "Asia/Kolkata", ...overrides }
}

/** A JSON Response, as fetch would return it. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
}
