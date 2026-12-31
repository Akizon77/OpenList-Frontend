// @vitest-environment jsdom
import { render } from "solid-js/web"
import { createSignal } from "solid-js"
import { expect, it } from "vitest"
import type { Obj } from "~/types"
import { isEmbyResumePath } from "~/utils/emby"
import { FileName } from "./FileName"

it("marks only the current episode without changing link names", () => {
  const parent = document.createElement("div")
  const [current, setCurrent] = createSignal(3)
  const names = ["E03.mkv", "E04.mkv"]
  const dispose = render(
    () => (
      <>
        {names.map((name, index) => (
          <a href={name}>
            <FileName
              obj={
                {
                  name,
                  get is_resume_current() {
                    return current() === index + 3
                  },
                } as Obj
              }
              color="red"
            />
          </a>
        ))}
      </>
    ),
    parent,
  )
  const links = Array.from(parent.querySelectorAll("a"))
  expect(links.map((link) => link.textContent)).toEqual([
    "* E03.mkv",
    "E04.mkv",
  ])
  setCurrent(4)
  expect(links.map((link) => link.textContent)).toEqual([
    "E03.mkv",
    "* E04.mkv",
  ])
  expect(links.map((link) => link.getAttribute("href"))).toEqual(names)
  dispose()
})

it("limits history invalidation to the Emby resume tree", () => {
  expect(isEmbyResumePath("Emby", "/继续观看")).toBe(true)
  expect(isEmbyResumePath("Emby", "/剧集/继续观看/剧 第1季")).toBe(true)
  expect(isEmbyResumePath("Local", "/继续观看")).toBe(false)
  expect(isEmbyResumePath("Emby", "/剧集/继续观看记录")).toBe(false)
})
