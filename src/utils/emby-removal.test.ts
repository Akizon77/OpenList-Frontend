import { expect, it } from "vitest"
import { removalMode } from "./emby"

it("only permits hiding direct resume entries on Emby", () => {
  const entry = { is_resume_entry: true }
  expect(removalMode("Emby", [entry, entry])).toBe("resume")
  expect(removalMode("Emby", [{}])).toBeUndefined()
  expect(removalMode("Emby", [entry, {}])).toBeUndefined()
  expect(removalMode("Emby", [])).toBeUndefined()
  expect(removalMode("Local", [entry])).toBeUndefined()
  expect(removalMode("Local", [{}])).toBe("file")
})
