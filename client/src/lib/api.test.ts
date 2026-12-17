import { afterEach, describe, expect, test, vi } from "vitest"

import { api, ApiError, setUnauthorizedHandler, tokenStore } from "@/lib/api"
import { jsonResponse } from "@/test/fixtures"

function mockFetch(response: Response | Error) {
  const fn = vi.fn((_url: string, _init?: RequestInit) => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)))
  vi.stubGlobal("fetch", fn)
  return fn
}

afterEach(() => {
  vi.unstubAllGlobals()
  setUnauthorizedHandler(() => {})
})

describe("api client", () => {
  test("sends the saved token as a Bearer header and JSON bodies", async () => {
    tokenStore.set("abc.def.ghi")
    const fetch = mockFetch(jsonResponse(201, { _id: "p1", name: "X" }))

    await api.createProject({ name: "X" })

    const [url, init = {}] = fetch.mock.calls[0]
    expect(url).toBe("/api/projects")
    expect(init.method).toBe("POST")
    expect(init.headers).toMatchObject({ Authorization: "Bearer abc.def.ghi", "Content-Type": "application/json" })
    expect(JSON.parse(init.body as string)).toEqual({ name: "X" })
  })

  test("builds query strings and leaves out empty filters", async () => {
    const fetch = mockFetch(jsonResponse(200, { items: [], page: 1, limit: 20, total: 0, totalPages: 1 }))

    await api.suggestions({ tool: "CODE0", q: "", decision: undefined, page: 2 })

    expect(fetch.mock.calls[0][0]).toBe("/api/suggestions?tool=CODE0&page=2")
  })

  test("turns the server's error shape into an ApiError with field messages", async () => {
    mockFetch(jsonResponse(400, { error: { code: "VALIDATION_ERROR", message: "Some fields are invalid", fields: { title: "Title is required" } } }))

    const err = await api.createProject({ name: "" }).catch((e) => e)

    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 400, code: "VALIDATION_ERROR", fields: { title: "Title is required" } })
  })

  test("a 401 while signed in calls the sign-out handler", async () => {
    tokenStore.set("expired")
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    mockFetch(jsonResponse(401, { error: { code: "INVALID_TOKEN", message: "Invalid or expired token" } }))

    await expect(api.me()).rejects.toThrow("Invalid or expired token")
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  test("a 401 on the sign-in form itself does not trigger sign-out", async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    mockFetch(jsonResponse(401, { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" } }))

    await expect(api.login({ email: "a@b.co", password: "x" })).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  test("a server that can't be reached gives a clear network error", async () => {
    mockFetch(new TypeError("Failed to fetch"))

    await expect(api.projects()).rejects.toMatchObject({ code: "NETWORK_ERROR", status: 0 })
  })

  test("a non-JSON error page (e.g. a proxy's 403) still becomes an ApiError", async () => {
    mockFetch(new Response("<html>Forbidden</html>", { status: 403, statusText: "Forbidden" }))

    await expect(api.projects()).rejects.toMatchObject({ status: 403, code: "HTTP_ERROR", message: "403 Forbidden" })
  })

  test("204 No Content resolves without parsing a body", async () => {
    mockFetch(new Response(null, { status: 204 }))

    await expect(api.deleteSuggestion("s1")).resolves.toBeUndefined()
  })
})
