import { describe, expect, test } from "vitest"

import { initialForm, toggleMethod, toInput, validateForm, withDecision, type SuggestionForm } from "@/lib/suggestion-form"
import { makeSuggestion, project } from "@/test/fixtures"

function validForm(overrides: Partial<SuggestionForm> = {}): SuggestionForm {
  return { ...initialForm(null, [project]), title: "Add pagination", methods: ["TESTS"], linesSuggested: "20", linesKept: "20", ...overrides }
}

describe("initialForm", () => {
  test("a new form uses the first project and sensible defaults", () => {
    const f = initialForm(null, [project])
    expect(f).toMatchObject({ project: "p1", tool: "CODE0", decision: "ACCEPTED", methods: [], linesSuggested: "" })
  })

  test("prefers the project the user is currently filtering by", () => {
    expect(initialForm(null, [project], "p9").project).toBe("p9")
  })

  test("editing copies the suggestion's values, with numbers as strings", () => {
    const f = initialForm(makeSuggestion({ linesSuggested: 12, linesKept: 7, decision: "EDITED" }), [project])
    expect(f).toMatchObject({ decision: "EDITED", linesSuggested: "12", linesKept: "7", methods: ["TESTS"] })
  })
})

describe("validateForm (mirrors the server's rules)", () => {
  test("a complete accepted suggestion is valid", () => {
    expect(validateForm(validForm())).toEqual({})
  })

  test("accepted or edited needs at least one verification method", () => {
    expect(validateForm(validForm({ methods: [] }))).toHaveProperty("verification.methods")
    expect(validateForm(validForm({ decision: "EDITED", methods: [] }))).toHaveProperty("verification.methods")
  })

  test("rejected needs no verification and ignores lines kept", () => {
    expect(validateForm(validForm({ decision: "REJECTED", methods: [], linesKept: "" }))).toEqual({})
  })

  test("lines kept can't be more than lines suggested", () => {
    expect(validateForm(validForm({ linesSuggested: "10", linesKept: "11" })).linesKept).toMatch(/more than/)
  })

  test.each(["", "-1", "3.5", "abc", "  "])("rejects %j as a line count", (value) => {
    expect(validateForm(validForm({ linesSuggested: value }))).toHaveProperty("linesSuggested")
  })

  test("requires a title and a project", () => {
    const errors = validateForm(validForm({ title: "   ", project: "" }))
    expect(Object.keys(errors).sort()).toEqual(["project", "title"])
  })
})

describe("withDecision", () => {
  test("switching to rejected sets lines kept to 0", () => {
    expect(withDecision(validForm({ linesKept: "15" }), "REJECTED").linesKept).toBe("0")
  })

  test("switching back from rejected starts from 'kept everything'", () => {
    const rejected = withDecision(validForm({ linesSuggested: "30" }), "REJECTED")
    expect(withDecision(rejected, "ACCEPTED").linesKept).toBe("30")
  })

  test("switching between accepted and edited keeps the user's number", () => {
    expect(withDecision(validForm({ linesKept: "12" }), "EDITED").linesKept).toBe("12")
  })
})

describe("toggleMethod and toInput", () => {
  test("toggles a method on and off", () => {
    const on = toggleMethod(validForm({ methods: [] }), "CODE_REVIEW")
    expect(on.methods).toEqual(["CODE_REVIEW"])
    expect(toggleMethod(on, "CODE_REVIEW").methods).toEqual([])
  })

  test("builds the request body: trimmed text, numbers, and 0 kept lines when rejected", () => {
    const body = toInput(validForm({ title: "  Fix bug  ", decision: "REJECTED", linesSuggested: "40", linesKept: "40", notes: " ok " }))
    expect(body).toMatchObject({ title: "Fix bug", linesSuggested: 40, linesKept: 0, verification: { methods: ["TESTS"], notes: "ok" } })
  })
})
