import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"

import { SuggestionSheet } from "@/components/suggestion-sheet"
import { api } from "@/lib/api"
import { Dashboard } from "@/pages/dashboard"
import { SuggestionsPage } from "@/pages/suggestions"
import { makeStats, makeSuggestion, project } from "@/test/fixtures"

describe("Dashboard", () => {
  test("shows the totals, and a dash for rates with nothing to divide by", () => {
    const stats = makeStats({
      totals: { ...makeStats().totals, count: 4, accepted: 2, edited: 1, rejected: 1, acceptanceRate: 50, editRate: 25, bugRate: null, testedRate: 66.7 },
    })
    render(<Dashboard stats={stats} onOpen={vi.fn()} />)

    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("50%")).toBeInTheDocument()
    expect(screen.getByText("66.7%")).toBeInTheDocument()
    expect(screen.getAllByText("—").length).toBeGreaterThan(0)
  })

  test("lists recently flagged bugs and opens one when clicked", async () => {
    const onOpen = vi.fn()
    const stats = makeStats({ recentBugs: [{ _id: "b1", title: "Off-by-one in paging", tool: "CODE0", taskType: "BUG_FIX", bugFlaggedAt: null }] })
    render(<Dashboard stats={stats} onOpen={onOpen} />)

    await userEvent.click(screen.getByText("Off-by-one in paging"))
    expect(onOpen).toHaveBeenCalledWith("b1")
  })

  test("a new account sees empty states instead of zeros", () => {
    render(<Dashboard stats={makeStats()} onOpen={vi.fn()} />)
    expect(screen.getByText("No bugs flagged. Nice.")).toBeInTheDocument()
    expect(screen.getAllByText("Nothing logged yet.")).toHaveLength(2)
  })
})

describe("Suggestions list", () => {
  const page = (items = [makeSuggestion()], extra = {}) => ({ items, page: 1, limit: 20, total: items.length, totalPages: 1, ...extra })

  test("shows each suggestion with its decision and bug tag, and opens it on click", async () => {
    const onOpen = vi.fn()
    const flagged = makeSuggestion({ _id: "s2", title: "Flaky test fix", causedBug: true, decision: "EDITED" })
    render(<SuggestionsPage page={page([flagged])} loading={false} filters={{ page: 1 }} setFilters={vi.fn()} projects={[project]} onOpen={onOpen} />)

    expect(screen.getByText("Edited")).toBeInTheDocument()
    expect(screen.getByText("Caused bug")).toBeInTheDocument()
    await userEvent.click(screen.getByText("Flaky test fix"))
    expect(onOpen).toHaveBeenCalledWith(flagged)
  })

  test("next page moves the page filter forward", async () => {
    const setFilters = vi.fn()
    render(<SuggestionsPage page={page([makeSuggestion()], { total: 45, totalPages: 3 })} loading={false} filters={{ page: 1 }} setFilters={setFilters} projects={[project]} onOpen={vi.fn()} />)

    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Previous/ })).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: /Next/ }))
    expect(setFilters).toHaveBeenCalledWith({ page: 2 })
  })

  test("search waits for a pause in typing, then filters from page 1", async () => {
    const setFilters = vi.fn()
    render(<SuggestionsPage page={page()} loading={false} filters={{ page: 3 }} setFilters={setFilters} projects={[project]} onOpen={vi.fn()} />)

    await userEvent.type(screen.getByLabelText("Search"), "stats")
    expect(setFilters).not.toHaveBeenCalledWith(expect.objectContaining({ q: "s" }))
    await vi.waitFor(() => expect(setFilters).toHaveBeenCalledWith({ page: 1, q: "stats" }))
  })

  test("different empty messages for 'nothing yet' and 'nothing matches'", () => {
    const { rerender } = render(<SuggestionsPage page={page([])} loading={false} filters={{ page: 1 }} setFilters={vi.fn()} projects={[]} onOpen={vi.fn()} />)
    expect(screen.getByText(/No suggestions yet/)).toBeInTheDocument()

    rerender(<SuggestionsPage page={page([])} loading={false} filters={{ page: 1, tool: "CODE0" }} setFilters={vi.fn()} projects={[]} onOpen={vi.fn()} />)
    expect(screen.getByText("No suggestions match these filters.")).toBeInTheDocument()
  })
})

describe("Suggestion detail panel", () => {
  const handlers = () => ({ onClose: vi.fn(), onEdit: vi.fn(), onChanged: vi.fn(), onDeleted: vi.fn() })

  test("flags a kept suggestion as a bug, with notes", async () => {
    const s = makeSuggestion()
    const setBug = vi.spyOn(api, "setBug").mockResolvedValue({ ...s, causedBug: true })
    const h = handlers()
    render(<SuggestionSheet suggestion={s} {...h} />)
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Flag as bug" }))
    await user.type(screen.getByPlaceholderText(/what broke/), "Missed an edge case")
    await user.click(screen.getByRole("button", { name: "Save bug flag" }))

    expect(setBug).toHaveBeenCalledWith("s1", { causedBug: true, bugNotes: "Missed an edge case" })
    expect(h.onChanged).toHaveBeenCalled()
  })

  test("a rejected suggestion can't be flagged as a bug", () => {
    render(<SuggestionSheet suggestion={makeSuggestion({ decision: "REJECTED", linesKept: 0, verification: { methods: [] } })} {...handlers()} />)
    expect(screen.getByRole("button", { name: "Flag as bug" })).toBeDisabled()
  })

  test("delete asks for confirmation first", async () => {
    const del = vi.spyOn(api, "deleteSuggestion").mockResolvedValue(undefined)
    const h = handlers()
    render(<SuggestionSheet suggestion={makeSuggestion()} {...h} />)
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Delete" }))
    expect(del).not.toHaveBeenCalled()
    expect(screen.getByText(/can't be undone/)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Yes, delete" }))
    expect(del).toHaveBeenCalledWith("s1")
    expect(h.onDeleted).toHaveBeenCalledWith("s1")
  })

  test("shows the server's message if the update conflicts", async () => {
    vi.spyOn(api, "setBug").mockRejectedValue(new Error("This suggestion was changed by another request. Reload and try again."))
    render(<SuggestionSheet suggestion={makeSuggestion({ causedBug: true })} {...handlers()} />)

    await userEvent.click(screen.getByRole("button", { name: "Remove bug flag" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("changed by another request")
  })
})
