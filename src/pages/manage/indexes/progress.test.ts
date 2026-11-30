import { describe, expect, it } from "vitest"
import {
  computeProgressPercent,
  formatElapsed,
  formatScanRate,
  isIndexRunning,
  resolveIndexStatus,
  statusColorScheme,
  statusIconColor,
  supportsIncrementalUpdate,
} from "./progress"

describe("index progress helpers", () => {
  it("prefers explicit backend status when present", () => {
    expect(
      resolveIndexStatus({
        obj_count: 10,
        is_done: true,
        status: "partial",
        last_done_time: "2026-11-30T10:00:00Z",
        error: "one dir failed",
      }),
    ).toBe("partial")
  })

  it("derives status cleanly for legacy payloads without status", () => {
    expect(
      resolveIndexStatus({
        obj_count: 0,
        is_done: false,
        last_done_time: null,
        error: "",
      }),
    ).toBe("scanning")

    expect(
      resolveIndexStatus({
        obj_count: 5,
        is_done: true,
        last_done_time: "2026-11-30T10:00:00Z",
        last_attempt_time: "2026-11-30T10:00:00Z",
        error: "partial failure",
      }),
    ).toBe("partial")

    expect(
      resolveIndexStatus({
        obj_count: 5,
        is_done: true,
        last_done_time: "2026-11-30T09:00:00Z",
        last_attempt_time: "2026-11-30T10:00:00Z",
        error: "all failed",
      }),
    ).toBe("failed")

    expect(
      resolveIndexStatus({
        obj_count: 0,
        is_done: true,
        last_done_time: null,
        error: "",
      }),
    ).toBe("idle")
  })

  it("treats scanning and writing as running states", () => {
    expect(isIndexRunning(undefined)).toBe(false)
    expect(
      isIndexRunning({
        obj_count: 0,
        is_done: false,
        last_done_time: null,
        error: "",
      }),
    ).toBe(true)
    expect(
      isIndexRunning({
        obj_count: 0,
        is_done: true,
        status: "writing",
        last_done_time: null,
        error: "",
      }),
    ).toBe(true)
    expect(
      isIndexRunning({
        obj_count: 10,
        is_done: true,
        status: "done",
        last_done_time: "2026-11-30T10:00:00Z",
        error: "",
      }),
    ).toBe(false)
  })

  it("maps statuses to consistent colors", () => {
    expect(statusColorScheme("done")).toBe("success")
    expect(statusColorScheme("scanning")).toBe("info")
    expect(statusColorScheme("partial")).toBe("warning")
    expect(statusColorScheme("failed")).toBe("danger")
    expect(statusColorScheme("skipped")).toBe("neutral")

    expect(statusIconColor("scanning", false)).toBe("$info9")
    expect(statusIconColor("scanning", true)).toBe("$warning9")
    expect(statusIconColor("done", false)).toBe("$success9")
    expect(statusIconColor("failed", true)).toBe("$danger9")
  })

  it("computes deterministic and indeterminate progress percentages", () => {
    expect(
      computeProgressPercent({
        obj_count: 0,
        is_done: false,
        status: "scanning",
        mode: "full",
        total_storages: 1,
        done_storages: 0,
        last_done_time: null,
        error: "",
      }),
    ).toBeNull()

    expect(
      computeProgressPercent({
        obj_count: 100,
        is_done: false,
        status: "scanning",
        mode: "full",
        total_storages: 4,
        done_storages: 2,
        last_done_time: null,
        error: "",
      }),
    ).toBe(50)

    expect(
      computeProgressPercent({
        obj_count: 100,
        is_done: false,
        status: "writing",
        mode: "update",
        written_count: 3000,
        write_total: 10000,
        last_done_time: null,
        error: "",
      }),
    ).toBe(30)
  })

  it("formats elapsed time, scan rate, and incremental update capability", () => {
    const start = "2026-11-30T10:00:00.000Z"
    const now = Date.parse("2026-11-30T10:02:05.000Z")
    expect(formatElapsed(start, now)).toBe("02:05")
    expect(formatScanRate(250, start, now)).toBe(2)
    expect(formatScanRate(10, start, Date.parse(start) + 500)).toBeNull()

    expect(supportsIncrementalUpdate(undefined, "database")).toBe(true)
    expect(supportsIncrementalUpdate(undefined, "bleve")).toBe(false)
    expect(
      supportsIncrementalUpdate(
        {
          obj_count: 0,
          is_done: true,
          supports_update: false,
          last_done_time: null,
          error: "",
        },
        "database",
      ),
    ).toBe(false)
  })
})
