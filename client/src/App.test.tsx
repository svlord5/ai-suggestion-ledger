import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"

import App from "@/App"
import { api, tokenStore } from "@/lib/api"
import { makeStats, makeSuggestion, project } from "@/test/fixtures"

const user = { _id: "u1", name: "Demo Developer", email: "demo@example.com" }

beforeEach(() => {
  location.hash = ""
  vi.spyOn(api, "projects").mockResolvedValue([project])
  vi.spyOn(api, "stats").mockResolvedValue(makeStats({ totals: { ...makeStats().totals, count: 1, accepted: 1, acceptanceRate: 100 } }))
  vi.spyOn(api, "suggestions").mockResolvedValue({ items: [makeSuggestion({ title: "Add pagination" })], page: 1, limit: 20, total: 1, totalPages: 1 })
})

describe("App", () => {
  test("signed out: shows the sign-in page", () => {
    render(<App />)
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument()
  })

  test("signing in loads the dashboard, and the sidebar switches pages", async () => {
    const login = vi.spyOn(api, "login").mockResolvedValue({ token: "t", user })
    render(<App />)
    const u = userEvent.setup()

    await u.type(screen.getByLabelText("Email"), "demo@example.com")
    await u.type(screen.getByLabelText("Password"), "demo-password-123")
    await u.click(screen.getByRole("button", { name: "Sign in" }))

    expect(login).toHaveBeenCalled()
    expect(tokenStore.get()).toBe("t")
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument()
    expect(await screen.findByText("100%")).toBeInTheDocument()

    await u.click(screen.getByRole("button", { name: /Suggestions/ }))
    expect(await screen.findByText("Add pagination")).toBeInTheDocument()
    expect(location.hash).toBe("#suggestions")
  })

  test("a saved token signs you straight back in; a rejected one shows sign-in", async () => {
    tokenStore.set("saved")
    vi.spyOn(api, "me").mockResolvedValueOnce({ user })
    const { unmount } = render(<App />)
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument()
    unmount()

    tokenStore.set("expired")
    vi.spyOn(api, "me").mockRejectedValueOnce(new Error("Invalid or expired token"))
    render(<App />)
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument()
    expect(tokenStore.get()).toBeNull()
  })

  test("signing out returns to the sign-in page and forgets the token", async () => {
    tokenStore.set("saved")
    vi.spyOn(api, "me").mockResolvedValueOnce({ user })
    render(<App />)

    await screen.findByRole("heading", { name: "Dashboard" })
    await userEvent.click(screen.getAllByRole("button", { name: "Sign out" })[0])

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument()
    expect(tokenStore.get()).toBeNull()
  })
})
