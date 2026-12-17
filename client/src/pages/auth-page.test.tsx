import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"

import { AuthContext, type AuthState } from "@/context/auth-context"
import { ApiError } from "@/lib/api"
import { AuthPage } from "@/pages/auth-page"

function renderPage(overrides: Partial<AuthState> = {}) {
  const auth: AuthState = { user: null, loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn(), ...overrides }
  render(
    <AuthContext.Provider value={auth}>
      <AuthPage />
    </AuthContext.Provider>,
  )
  return auth
}

describe("Sign-in page", () => {
  test("signs in with the typed email and password", async () => {
    const auth = renderPage()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText("Email"), "me@example.com")
    await user.type(screen.getByLabelText("Password"), "password123")
    await user.click(screen.getByRole("button", { name: "Sign in" }))

    expect(auth.login).toHaveBeenCalledWith("me@example.com", "password123")
  })

  test("shows the server's message for wrong credentials", async () => {
    renderPage({ login: vi.fn().mockRejectedValue(new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect")) })
    const user = userEvent.setup()

    await user.type(screen.getByLabelText("Email"), "me@example.com")
    await user.type(screen.getByLabelText("Password"), "wrong-password")
    await user.click(screen.getByRole("button", { name: "Sign in" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect")
  })

  test("shows field errors from the server next to the right input when registering", async () => {
    renderPage({
      register: vi.fn().mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "Some fields are invalid", { password: "Password must be at least 8 characters" })),
    })
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Create an account" }))
    await user.type(screen.getByLabelText("Name"), "Suraj")
    await user.type(screen.getByLabelText("Email"), "me@example.com")
    await user.type(screen.getByLabelText("Password"), "short")
    await user.click(screen.getByRole("button", { name: "Create account" }))

    expect(await screen.findByText("Password must be at least 8 characters")).toBeInTheDocument()
  })

  test("a duplicate email gets a friendly message", async () => {
    renderPage({ register: vi.fn().mockRejectedValue(new ApiError(409, "DUPLICATE", "Already exists", { email: "already exists" })) })
    const user = userEvent.setup()

    await user.click(screen.getByRole("button", { name: "Create an account" }))
    await user.type(screen.getByLabelText("Name"), "Suraj")
    await user.type(screen.getByLabelText("Email"), "me@example.com")
    await user.type(screen.getByLabelText("Password"), "password123")
    await user.click(screen.getByRole("button", { name: "Create account" }))

    expect(await screen.findByText("An account with this email already exists.")).toBeInTheDocument()
  })

  test("'Use demo account' fills the form but does not sign in", async () => {
    const auth = renderPage()
    const user = userEvent.setup()

    await user.click(screen.getByText("Demo account"))
    await user.click(screen.getByRole("button", { name: "Use demo account" }))

    expect(screen.getByLabelText("Email")).toHaveValue("demo@example.com")
    expect(screen.getByLabelText("Password")).toHaveValue("demo-password-123")
    expect(auth.login).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveFocus()
  })

  test("the demo account box is hidden on Create account", async () => {
    renderPage()
    const user = userEvent.setup()

    expect(screen.getByText("Demo account")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Create an account" }))
    expect(screen.queryByText("Demo account")).not.toBeInTheDocument()
  })
})
