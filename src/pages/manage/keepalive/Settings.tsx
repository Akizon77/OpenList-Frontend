import { Box, Grid, Text } from "@hope-ui/solid"
import { For, Show } from "solid-js"
import type { Addition, DriverItem } from "~/types"
import { Item, type ItemProps } from "../storages/Item"
import { tx } from "./labels"

export function KeepaliveSettings(props: {
  items: DriverItem[]
  values: Addition
  change: (key: string, value: Addition[string]) => void
}) {
  const value = (key: string) => props.values["keepalive_" + key]
  const field = (item: DriverItem) => (
    <Item
      {...item}
      type={item.type as ItemProps["type"]}
      driver="Emby"
      value={props.values[item.name] as any}
      onChange={(v: Addition[string]) => props.change(item.name, v)}
    />
  )
  return (
    <Box
      borderWidth="1px"
      borderColor="$neutral5"
      rounded="$lg"
      p="$4"
      my="$4"
      w="$full"
    >
      <details open={!!value("enabled")}>
        <summary style={{ cursor: "pointer", "font-weight": "600" }}>
          {tx("Emby 自动保活", "Emby automatic keepalive")} ·{" "}
          {value("enabled") ? tx("已启用", "On") : tx("已关闭", "Off")}
        </summary>
        <Box mt="$3">
          <For each={props.items.filter((i) => i.name === "keepalive_enabled")}>
            {field}
          </For>
        </Box>
        <Show when={value("enabled")}>
          <Text my="$3" fontSize="$sm">
            {tx(
              "需安装本地 FFmpeg。后台将读取真实视频流、写入 Emby 观看历史，每 10 秒上报进度。首次查不到有效历史时，24 小时内执行。请确认服务器允许自动播放。",
              "Requires local FFmpeg. Reads video data and updates Emby history every 10 seconds. Without prior history the first run is within 24 hours. Check that the server permits automation.",
            )}
          </Text>
          <Grid
            gap="$4"
            templateColumns={{
              "@initial": "1fr",
              "@md": "repeat(2,minmax(0,1fr))",
              "@xl": "repeat(3,minmax(0,1fr))",
            }}
          >
            <For
              each={props.items.filter(
                (i) =>
                  i.name.startsWith("keepalive_") &&
                  i.name !== "keepalive_enabled",
              )}
            >
              {field}
            </For>
          </Grid>
          <Box
            mt="$3"
            p="$3"
            rounded="$md"
            bg="$info3"
            color="$info11"
            fontSize="$sm"
          >
            {tx("从上次有效观看起的第", "After last playback, days")}{" "}
            {value("earliest")}–{value("latest")} {tx("天", "")} ·{" "}
            {value("windows")} {tx("（服务器时间）", "(server time)")} · ≤{" "}
            {value("max_mb")} MiB / {tx("次", "attempt")}
          </Box>
        </Show>
      </details>
    </Box>
  )
}
