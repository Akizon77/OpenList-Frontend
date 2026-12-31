import {
  Badge,
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  Text,
  VStack,
} from "@hope-ui/solid"
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
} from "solid-js"
import { createStore, reconcile } from "solid-js/store"
import { BsArrowClockwise, BsPlayCircle } from "solid-icons/bs"
import type { Resp } from "~/types"
import { useRouter, useTitle } from "~/hooks"
import { handleResp, notify, r } from "~/utils"
import { label, tx } from "./labels"
import {
  duration,
  remaining,
  size,
  type Row,
  type Run,
  type Summary,
} from "./model"

const base = "/admin/emby/keepalive"
const date = (t: string) =>
  !t || t.startsWith("0001")
    ? "—"
    : new Date(t).toLocaleString(currentLocale(), {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
function currentLocale() {
  return tx("zh-CN", "en")
}
function ExecutionLog(props: { id: number }) {
  const [page, setPage] = createSignal(1)
  const [total, setTotal] = createSignal(0)
  const [rows, setRows] = createSignal<Run[]>([])
  async function load(n: number) {
    const resp = await r.get<unknown, Resp<{ total: number; content: Run[] }>>(
      base + "/logs",
      {
        params: { id: props.id, page: n },
      },
    )
    handleResp(resp, (data: { total: number; content: Run[] }) => {
      setRows(data.content)
      setTotal(data.total)
      setPage(n)
    })
  }
  onMount(() => void load(1))
  return (
    <Box mt="$3" pt="$3" borderTopWidth="1px" borderColor="$neutral5">
      <Flex gap="$2" alignItems="center" wrap="wrap">
        <Text fontWeight="$medium">
          {tx("执行记录", "Activity")} · {total()}
        </Text>
        <Button size="xs" variant="ghost" onClick={() => void load(1)}>
          {tx("刷新", "Refresh")}
        </Button>
        <Show when={total() > 20}>
          <Button
            size="xs"
            disabled={page() <= 1}
            onClick={() => void load(page() - 1)}
          >
            ‹
          </Button>
          {page()}
          <Button
            size="xs"
            disabled={page() * 20 >= total()}
            onClick={() => void load(page() + 1)}
          >
            ›
          </Button>
        </Show>
      </Flex>
      <For each={rows()}>
        {(item) => (
          <Box mt="$2" fontSize="$sm">
            <Text>
              {date(item.started)} – {date(item.ended)} ·{" "}
              <b>{label(item.result)}</b> · {item.name || "—"}
            </Text>
            <Text color="$neutral11">
              {duration(item.played)} · {size(item.bytes)} ·{" "}
              {tx("重试", "Retry")} {item.retry} {item.reason}
            </Text>
          </Box>
        )}
      </For>
    </Box>
  )
}
export default function Dashboard() {
  const { to, searchParams } = useRouter()
  useTitle(() => tx("Emby 保活", "Emby keepalive"))
  const [data, setData] = createStore<{ summary?: Summary }>({})
  const filter = createMemo(() => Number(searchParams.storage_id) || 0)
  const [logs, setLogs] = createSignal(filter())
  createEffect(() => setLogs(filter()))
  const [busy, setBusy] = createSignal(0)
  let request = 0
  async function refresh() {
    const id = ++request
    const resp = await r.get<unknown, Resp<Summary>>(base + "/list")
    if (id === request)
      handleResp(resp, (next) => setData("summary", reconcile(next)))
  }
  onMount(() => {
    void refresh()
    let elapsed = 0
    const timer = window.setInterval(() => {
      if (document.hidden) return
      elapsed += 3000
      if (rows().some((x) => x.running) || elapsed >= 15000) {
        elapsed = 0
        void refresh()
      }
    }, 3000)
    onCleanup(() => window.clearInterval(timer))
  })
  const rows = createMemo(() => data.summary?.content ?? [])
  const summary = createMemo(() => {
    const enabled = rows().filter((x) => x.status !== "disabled")
    const failed = (x: Row) =>
      !!x.failures || x.warning === "expired" || x.status === "paused"
    return [
      [tx("已启用", "Enabled"), enabled.length],
      [
        tx("正常", "Healthy"),
        enabled.filter((x) => !failed(x) && !x.warning).length,
      ],
      [
        tx("临期", "Expiring"),
        enabled.filter((x) => x.warning === "expiring").length,
      ],
      [tx("异常", "Issues"), enabled.filter(failed).length],
      [
        tx("本月流量", "This month"),
        size(
          (data.summary?.month_bytes || 0) +
            enabled
              .filter((x) => x.status === "playing")
              .reduce((a, x) => a + x.bytes, 0),
        ),
      ],
    ]
  })
  async function act(x: Row, key: string) {
    if (
      key === "run" &&
      !window.confirm(
        tx(
          "立即执行会读取视频流并写入观看历史，确定继续？",
          "Start streaming and update watch history now?",
        ),
      )
    )
      return
    setBusy(x.id)
    try {
      const resp = await r.post<unknown, Resp<null>>(base + "/" + key, {
        id: x.id,
      })
      handleResp(resp, () => {
        notify.success(tx("操作已提交", "Request accepted"))
        void refresh()
      })
    } finally {
      setBusy(0)
    }
  }
  return (
    <VStack w="$full" alignItems="stretch" spacing="$4">
      <Flex
        justifyContent="space-between"
        alignItems="center"
        wrap="wrap"
        gap="$2"
      >
        <Heading size="lg">{tx("Emby 保活", "Emby keepalive")}</Heading>
        <Flex gap="$2" wrap="wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => to("/@manage/settings/notifications")}
          >
            {tx("消息通知", "Notifications")}
          </Button>
          <Button
            size="sm"
            leftIcon={<BsArrowClockwise />}
            onClick={() => void refresh()}
          >
            {tx("刷新", "Refresh")}
          </Button>
        </Flex>
      </Flex>
      <Grid
        gap="$2"
        templateColumns={{
          "@initial": "repeat(2,minmax(0,1fr))",
          "@lg": "repeat(5,minmax(0,1fr))",
        }}
      >
        <For each={summary()}>
          {(kv) => (
            <Box
              css={{
                "@media(max-width: 991px)": {
                  "&:last-child": { gridColumn: "1 / -1" },
                },
              }}
              rounded="$lg"
              p="$3"
              borderWidth="1px"
              borderColor="$neutral5"
              shadow="$sm"
            >
              <Text fontSize="$sm" color="$neutral11">
                {kv[0]}
              </Text>
              <Text fontSize="$xl" fontWeight="$semibold">
                {kv[1]}
              </Text>
            </Box>
          )}
        </For>
      </Grid>
      <Text fontSize="$sm" color="$neutral11">
        {tx("计划按服务器时区执行", "Server schedule")} ·{" "}
        {data.summary?.timezone}
        {" · "}
        {tx("下方时间按浏览器时区显示", "Dates shown in browser time")} ·{" "}
        {Intl.DateTimeFormat().resolvedOptions().timeZone}
      </Text>
      <Show when={filter()}>
        <Button
          size="sm"
          variant="outline"
          onClick={() => to("/@manage/emby-keepalive")}
        >
          {tx("查看全部存储", "All mounts")}
        </Button>
      </Show>
      <Show when={data.summary && !rows().length}>
        <Text>
          {tx(
            "尚未添加 Emby 存储。请在存储设置中添加并启用自动保活。",
            "Add an Emby storage and enable automatic keepalive in its settings.",
          )}
        </Text>
      </Show>
      <For each={rows().filter((x) => !filter() || x.id === filter())}>
        {(x) => (
          <Box
            rounded="$lg"
            borderWidth="1px"
            borderColor="$neutral5"
            shadow="$sm"
            p="$4"
            style={{ "overflow-wrap": "anywhere" }}
          >
            <Flex alignItems="center" gap="$2" wrap="wrap">
              <Heading size="base">{x.mount}</Heading>
              <Badge
                colorScheme={
                  x.status === "disabled"
                    ? "neutral"
                    : x.status === "paused"
                      ? "danger"
                      : x.failures
                        ? "warning"
                        : "info"
                }
              >
                {x.disabled
                  ? tx("存储已禁用", "Mount disabled")
                  : label(x.status)}
              </Badge>
              <Show when={x.warning}>
                <Badge
                  colorScheme={x.warning === "expired" ? "danger" : "warning"}
                >
                  {label(x.warning)}
                </Badge>
              </Show>
            </Flex>
            <Show when={x.status !== "disabled"}>
              <Grid
                my="$4"
                gap="$3"
                templateColumns={{
                  "@initial": "repeat(2,minmax(0,1fr))",
                  "@lg": "repeat(4,minmax(0,1fr))",
                }}
              >
                <For
                  each={[
                    [tx("最近成功", "Last success"), date(x.last)],
                    [tx("下次执行", "Next run"), date(x.next)],
                    [
                      tx("保活期限", "Deadline"),
                      date(x.deadline) + remaining(x.deadline, tx("天", "d")),
                    ],
                    [tx("连续失败", "Failures"), String(x.failures)],
                  ]}
                >
                  {(kv) => (
                    <Box>
                      <Text fontSize="$sm" color="$neutral11">
                        {kv[0]}
                      </Text>
                      <Text fontWeight="$medium">{kv[1]}</Text>
                    </Box>
                  )}
                </For>
              </Grid>
              <Show when={x.film}>
                <Text fontSize="$sm">
                  {x.film} · {duration(x.position)} / {duration(x.duration)} ·{" "}
                  {size(x.bytes)}
                </Text>
                <progress
                  style={{ width: "100%" }}
                  value={x.position}
                  max={x.duration || 1}
                />
              </Show>
              <Show when={x.reason}>
                <Text color="$warning11" mb="$2" fontSize="$sm">
                  {x.reason}
                </Text>
              </Show>
            </Show>
            <Flex gap="$2" mt="$3" wrap="wrap">
              <Show when={x.status !== "disabled"}>
                <Show
                  when={x.running}
                  fallback={
                    <>
                      <Button
                        size="sm"
                        leftIcon={<BsPlayCircle />}
                        disabled={!!busy()}
                        onClick={() => void act(x, "run")}
                      >
                        {tx("立即执行", "Run now")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!!busy()}
                        onClick={() => void act(x, "check")}
                      >
                        {tx("检查历史", "Check history")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!!busy() || x.status === "verifying"}
                        onClick={() => void act(x, "reschedule")}
                      >
                        {tx("重新安排", "Reschedule")}
                      </Button>
                    </>
                  }
                >
                  <Button
                    size="sm"
                    colorScheme="danger"
                    disabled={!!busy()}
                    onClick={() => void act(x, "cancel")}
                  >
                    {tx("取消本次任务", "Cancel run")}
                  </Button>
                </Show>
              </Show>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLogs(logs() === x.id ? 0 : x.id)}
              >
                {logs() === x.id
                  ? tx("收起记录", "Hide logs")
                  : tx("执行记录", "Activity")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => to("/@manage/storages/edit/" + x.id)}
              >
                {tx("编辑设置", "Settings")}
              </Button>
            </Flex>
            <Show when={logs() === x.id}>
              <ExecutionLog id={x.id} />
            </Show>
          </Box>
        )}
      </For>
    </VStack>
  )
}
