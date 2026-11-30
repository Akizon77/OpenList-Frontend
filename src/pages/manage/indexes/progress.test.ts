import { describe, expect, it } from "vitest"
import {
  IndexProgress,
  isIndexRunning,
  resolveIndexStatus,
  statusColorScheme,
  statusIconColor,
} from "./progress"

function baseProgress(overrides: Partial<IndexProgress> = {}): IndexProgress {
  return {
    obj_count: 0,
    is_done: true,
    last_done_time: null,
    error: "",
    ...overrides,
  }
}

describe("index progress helpers", () => {
  it("prefers explicit backend status", () => {
    expect(
      resolveIndexStatus(baseProgress({ status: "partial", error: "1 error" })),
    ).toBe("partial")
    expect(
      resolveIndexStatus(baseProgress({ status: "writing", is_done: false })),
    ).toBe("writing")
    expect(
      resolveIndexStatus(baseProgress({ status: "stopped", error: "stopped" })),
    ).toBe("stopped")
  })

  it("infers status when older backend omits status field", () => {
    const ts = "2026-11-30T00:00:00Z"
    expect(resolveIndexStatus(baseProgress())).toBe("idle")
    expect(resolveIndexStatus(baseProgress({ is_done: false }))).toBe(
      "scanning",
    )
    expect(resolveIndexStatus(baseProgress({ last_done_time: ts }))).toBe(
      "done",
    )
    expect(
      resolveIndexStatus(
        baseProgress({
          last_done_time: ts,
          last_attempt_time: ts,
          error: "partial err",
        }),
      ),
    ).toBe("partial")
    expect(resolveIndexStatus(baseProgress({ error: "fatal err" }))).toBe(
      "failed",
    )
  })

  it("detects running state accurately", () => {
    expect(isIndexRunning(undefined)).toBe(false)
    expect(
      isIndexRunning(baseProgress({ is_done: true, status: "done" })),
    ).toBe(false)
    expect(
      isIndexRunning(baseProgress({ is_done: false, status: "scanning" })),
    ).toBe(true)
    expect(
      isIndexRunning(baseProgress({ is_done: false, status: "writing" })),
    ).toBe(true)
  })

  it("maps status to badge and icon colors", () => {
    expect(statusColorScheme("done")).toBe("success")
    expect(statusColorScheme("partial")).toBe("warning")
    expect(statusColorScheme("stopped")).toBe("warning")
    expect(statusColorScheme("failed")).toBe("danger")
    expect(statusColorScheme("scanning")).toBe("info")
    expect(statusColorScheme("skipped")).toBe("neutral")

    expect(statusIconColor("scanning", false)).toBe("$accent9")
    expect(statusIconColor("scanning", true)).toBe("$warning9")
    expect(statusIconColor("partial", true)).toBe("$warning9")
    expect(statusIconColor("failed", true)).toBe("$danger9")
  })
})
