// @vitest-environment jsdom
import { render } from "solid-js/web"
import type { JSX } from "solid-js"
import { afterEach, expect, it, vi } from "vitest"
import { ObjStore, appendObjs, objStore, sortObjs } from "~/store/obj"
import type { FsListResp, Obj } from "~/types"
import { usePath } from "~/hooks/usePath"
import ListLayout from "./List"
import GridLayout from "./Grid"

let path = "/Emby/继续观看"
const { fsList } = vi.hoisted(() => ({ fsList: vi.fn() }))

vi.mock("~/hooks/useRouter", () => ({
  useRouter: () => ({ pathname: () => path, searchParams: {} }),
}))
vi.mock("~/hooks", () => ({
  useRouter: () => ({ pathname: () => path }),
  usePath: () => ({}),
  useUtil: () => ({ isHide: () => false }),
  useT: () => (key: string) => key,
}))
vi.mock("~/utils", async () => ({
  ...(await import("~/utils/str")),
  ...(await import("~/utils/bus")),
  log: vi.fn(),
  fsList,
  handleRespWithoutNotify: (
    resp: FsListResp,
    success: (data: FsListResp["data"]) => void,
  ) => success(resp.data),
  hoverColor: () => "gray",
  showDiskUsage: () => false,
}))
vi.mock("~/store", async () => ({
  ...(await import("~/store/obj")),
  local: { grid_item_size: "80" },
  getPagination: () => ({ type: "load_more", size: 2 }),
  hasHistory: () => false,
  getHistoryKey: (dir: string) => dir,
  clearHistory: vi.fn(),
  getMainColor: () => "red",
}))
vi.mock("~/utils/icon", () => ({ getIconByObj: () => "span" }))
vi.mock("~/components", () => ({ LinkWithPush: "a" }))
vi.mock("@hope-ui/solid", () => {
  const box = (props: JSX.HTMLAttributes<HTMLDivElement>) => (
    <div class={props.class}>{props.children}</div>
  )
  return {
    HStack: box,
    VStack: box,
    Center: box,
    Grid: box,
    Icon: box,
    Text: (props: JSX.HTMLAttributes<HTMLSpanElement>) => (
      <span class={props.class} onClick={props.onClick}>
        {props.children}
      </span>
    ),
  }
})
vi.mock("./helper", () => ({
  useSelectWithMouse: () => ({ registerSelectContainer: vi.fn() }),
}))
vi.mock("solid-motionone", () => ({
  Motion: { div: (props: { children: JSX.Element }) => props.children },
}))
vi.mock("solid-contextmenu", () => ({ useContextMenu: () => ({}) }))

const file = (name: string, current = false) =>
  ({
    name,
    is_resume_current: current,
    modified: "0001-01-01T00:00:00Z",
    size: 1,
    is_dir: false,
  }) as Obj

const parent = document.createElement("div")
document.body.append(parent)
let dispose: (() => void) | undefined
const open = (dir: string, files: Obj[], preserve = true, grid = false) => {
  dispose?.()
  path = dir
  ObjStore.setObjs(files, preserve)
  dispose = render(() => (grid ? <GridLayout /> : <ListLayout />), parent)
}
const names = () => objStore.objs.map((item) => item.name)
const clickName = () =>
  parent.querySelector<HTMLElement>(".title span")!.click()

afterEach(() => {
  dispose?.()
  dispose = undefined
  localStorage.clear()
  vi.restoreAllMocks()
})

it("ignores saved sorting, sorts loaded items temporarily and resets on a fresh list", () => {
  const root = "/Emby/继续观看"
  const key = "dir_sort_" + root
  const saved = JSON.stringify({ orderBy: "name", reverse: false })
  localStorage.setItem(key, saved)
  const read = vi.spyOn(Storage.prototype, "getItem")
  const write = vi.spyOn(Storage.prototype, "setItem")
  open(root, [file("Z"), file("A")])
  expect(names()).toEqual(["Z", "A"])
  expect(parent.querySelector(".modified")?.textContent).toBe("—")
  appendObjs([file("M")])
  expect(names()).toEqual(["Z", "A", "M"])
  clickName()
  expect(names()).toEqual(["A", "M", "Z"])
  appendObjs([file("C")])
  expect(names()).toEqual(["A", "C", "M", "Z"])
  clickName()
  expect(names()).toEqual(["Z", "M", "C", "A"])
  expect(read).not.toHaveBeenCalledWith(key)
  expect(write).not.toHaveBeenCalledWith(key, expect.anything())
  open(root, [file("M"), file("Z")])
  appendObjs([file("B")])
  expect(names()).toEqual(["M", "Z", "B"])
  open(root + "/Show", [file("Z"), file("A")])
  expect(names()).toEqual(["Z", "A"])
  clickName()
  expect(names()).toEqual(["A", "Z"])
  open(root, [file("Z"), file("A")])
  expect(names()).toEqual(["Z", "A"])
  expect(localStorage.getItem(key)).toBe(saved)
})

it("still persists normal folder sorting without leaking it into a season", () => {
  const dir = "/Emby/Library"
  open(dir, [file("Z"), file("A")], false)
  clickName()
  expect(names()).toEqual(["A", "Z"])
  expect(JSON.parse(localStorage.getItem("dir_sort_" + dir)!)).toEqual({
    orderBy: "name",
    reverse: false,
  })
  open("/Emby/继续观看/Show", [file("Z"), file("A")])
  expect(names()).toEqual(["Z", "A"])
  open(dir, [file("Z"), file("A")], false)
  expect(names()).toEqual(["A", "Z"])
  clickName()
  expect(names()).toEqual(["Z", "A"])
})

it("uses the list response for new pages and restores server order on refresh", async () => {
  path = "/Emby/继续观看"
  vi.spyOn(window, "scroll").mockImplementation(() => {})
  fsList.mockImplementation(async (dir: string, _: string, page: number) => ({
    code: 200,
    data: {
      ...(dir === path ? { preserve_order: true } : {}),
      content: page === 2 ? [file("M"), file("B")] : [file("Z"), file("A")],
      total: 4,
      provider: "Emby",
    },
  }))
  const route = usePath()
  route.setPathAs(path)
  await route.handlePathChange(path, 1)
  expect(objStore.preserve_order).toBe(true)
  sortObjs("name")
  await route.loadMore()
  expect(names()).toEqual(["A", "B", "M", "Z"])
  await route.refresh()
  expect(names()).toEqual(["Z", "A", "M", "B"])
  sortObjs("name")
  await route.handlePathChange(path, 2)
  expect(names()).toEqual(["M", "B"])
  expect(objStore.temporarySort).toBeNull()
  await route.handleFolder("/Emby/Library", 1)
  expect(objStore.preserve_order).toBe(false)
})

it.each([false, true])(
  "moves only the visual marker on refreshed season data (grid=%s)",
  (grid) => {
    const season = "/Emby/继续观看/Show"
    open(season, [file("E1", true), file("E2")], true, grid)
    expect(parent.textContent).toContain("* E1")
    expect(parent.querySelectorAll("strong")).toHaveLength(1)
    open(season, [file("E1"), file("E2", true)], true, grid)
    expect(parent.textContent).toContain("* E2")
    expect(parent.querySelectorAll("strong")).toHaveLength(1)
    expect(names()).toEqual(["E1", "E2"])
  },
)
