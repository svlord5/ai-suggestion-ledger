import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"

import { SuggestionDialog } from "@/components/suggestion-dialog"
import { api, ApiError } from "@/lib/api"
import { makeSuggestion, project } from "@/test/fixtures"

function renderDialog(props: Partial<Parameters<typeof SuggestionDialog>[0]> = {}) {
  const onSaved = vi.fn()
  const onOpenChange = vi.fn()
  render(<SuggestionDialog open onOpenChange={onOpenChange} suggestion={null} projects={[project]} onSaved={onSaved} {...props} />)
  return { onSaved, onOpenChange, dialog: screen.getByRole("dialog") }
}

describe("Log suggestion dialog", () => {
  test("won't save accepted code without a verification method, and says why", async () => {
    const create = vi.spyOn(api, "createSuggestion")
    const { dialog } = renderDialog()
    const user = userEvent.setup()

    await user.type(within(dialog).getByLabelText("Title"), "Add pagination")
    await user.type(within(dialog).getByLabelText("Lines suggested"), "20")
    await user.type(within(dialog).getByLabelText("Lines kept"), "20")
    await user.click(within(dialog).getByRole("button", { name: "Log suggestion" }))

    expect(within(dialog).getByText(/needs at least one verification method/)).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  test("sends the right body once the form is valid, then closes", async () => {
    const saved = makeSuggestion({ title: "Add pagination" })
    const create = vi.spyOn(api, "createSuggestion").mockResolvedValue(saved)
    const { onSaved, onOpenChange, dialog } = renderDialog()
    const user = userEvent.setup()

    await user.type(within(dialog).getByLabelText("Title"), "  Add pagination ")
    await user.click(within(dialog).getByLabelText("Ran tests"))
    await user.type(within(dialog).getByLabelText("Lines suggested"), "20")
    await user.type(within(dialog).getByLabelText("Lines kept"), "15")
    await user.click(within(dialog).getByRole("button", { name: "Log suggestion" }))

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ project: "p1", title: "Add pagination", decision: "ACCEPTED", linesSuggested: 20, linesKept: 15, verification: { methods: ["TESTS"], notes: "" } }),
    )
    expect(onSaved).toHaveBeenCalledWith(saved)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  test("choosing Rejected locks lines kept at 0 and makes verification optional", async () => {
    const create = vi.spyOn(api, "createSuggestion").mockResolvedValue(makeSuggestion({ decision: "REJECTED" }))
    const { dialog } = renderDialog()
    const user = userEvent.setup()

    await user.type(within(dialog).getByLabelText("Title"), "Rewrite the auth flow")
    await user.type(within(dialog).getByLabelText("Lines suggested"), "40")
    await user.click(within(dialog).getByRole("radio", { name: "Rejected" }))

    const kept = within(dialog).getByLabelText("Lines kept")
    expect(kept).toBeDisabled()
    expect(kept).toHaveValue(0)
    expect(within(dialog).getByText("Verification (optional)")).toBeInTheDocument()

    await user.click(within(dialog).getByRole("button", { name: "Log suggestion" }))
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ decision: "REJECTED", linesKept: 0 }))
  })

  test("shows the server's field errors next to the inputs", async () => {
    vi.spyOn(api, "createSuggestion").mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Some fields are invalid", { title: "Title must be 1-140 characters" }))
    const { dialog } = renderDialog()
    const user = userEvent.setup()

    await user.type(within(dialog).getByLabelText("Title"), "x")
    await user.click(within(dialog).getByLabelText("Code review"))
    await user.type(within(dialog).getByLabelText("Lines suggested"), "1")
    await user.type(within(dialog).getByLabelText("Lines kept"), "1")
    await user.click(within(dialog).getByRole("button", { name: "Log suggestion" }))

    expect(await within(dialog).findByText("Title must be 1-140 characters")).toBeInTheDocument()
  })

  test("editing starts from the suggestion's values and sends an update", async () => {
    const existing = makeSuggestion({ _id: "s9", title: "Old title", linesSuggested: 10, linesKept: 8, decision: "EDITED" })
    const update = vi.spyOn(api, "updateSuggestion").mockResolvedValue({ ...existing, title: "New title" })
    const { dialog } = renderDialog({ suggestion: existing })
    const user = userEvent.setup()

    expect(within(dialog).getByText("Edit suggestion")).toBeInTheDocument()
    const title = within(dialog).getByLabelText("Title")
    expect(title).toHaveValue("Old title")

    await user.clear(title)
    await user.type(title, "New title")
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }))

    expect(update).toHaveBeenCalledWith("s9", expect.objectContaining({ title: "New title", decision: "EDITED", linesKept: 8 }))
  })

  test("with no projects, it asks you to create one first", () => {
    const { dialog } = renderDialog({ projects: [] })
    expect(within(dialog).getByText(/Create a project first/)).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Log suggestion" })).toBeDisabled()
  })
})
