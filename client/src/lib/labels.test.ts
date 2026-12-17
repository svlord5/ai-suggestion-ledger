import { afterEach, describe, expect, test, vi } from "vitest"

import { pct } from "@/lib/labels"
import { viewFromHash } from "@/lib/navigation"
import { ago } from "@/lib/time"

describe("pct", () => {
  test("formats a rate, and shows a dash when there was nothing to divide by", () => {
    expect(pct(62.5)).toBe("62.5%")
    expect(pct(0)).toBe("0%")
    expect(pct(null)).toBe("—")
  })
})

describe("ago", () => {
  afterEach(() => vi.useRealTimers())

  test("describes how long ago something happened", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-17T12:00:00Z"))

    expect(ago("2026-12-17T11:59:50Z")).toBe("just now")
    expect(ago("2026-12-17T09:00:00Z")).toMatch(/3 hours ago/)
    expect(ago("2026-12-14T12:00:00Z")).toMatch(/3 days ago/)
  })
})

describe("viewFromHash", () => {
  test("opens the page named in the URL hash, and falls back to the dashboard", () => {
    expect(viewFromHash("#projects")).toBe("projects")
    expect(viewFromHash("#nope")).toBe("dashboard")
    expect(viewFromHash("")).toBe("dashboard")
  })
})
