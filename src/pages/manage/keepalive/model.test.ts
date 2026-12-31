import { expect, it } from "vitest"
import { duration, remaining, size } from "./model"

it("renders actual media ticks and transferred bytes", () => {
  expect(duration(900_000_000)).toBe("1:30")
  expect(size(2 ** 20)).toBe("1.0 MiB")
  expect(size(2 ** 30)).toBe("1.00 GiB")
})
it("omits unknown and expired deadlines", () => {
  expect(remaining("0001-01-01T00:00:00Z", "d", 0)).toBe("")
  expect(remaining("1970-01-01T00:00:00Z", "d", 1000)).toBe("")
  expect(remaining("1970-01-02T00:01:00Z", "d", 0)).toBe(" · 2d")
})
