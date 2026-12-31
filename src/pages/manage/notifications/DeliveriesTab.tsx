import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Spinner,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useColorModeValue,
  VStack,
} from "@hope-ui/solid"
import { BsArrowClockwise, BsArrowRepeat, BsSend } from "solid-icons/bs"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"
import { useFetch, useListFetch } from "~/hooks"
import type { PEmptyResp, PResp } from "~/types"
import { handleResp, notify } from "~/utils"
import { notificationApi } from "./api"
import { deliveryStatusColorScheme, formatNotificationTime } from "./helpers"
import { deliveryStatusLabel, tx } from "./i18n"
import { PaginationBar } from "./PaginationBar"
import type {
  DeliveryListData,
  NotificationChannel,
  NotificationDelivery,
} from "./types"

const PER_PAGE = 20

export interface DeliveriesTabProps {
  channels: NotificationChannel[]
  refreshSignal: number
  onFailedCountChange?: (count: number) => void
}

export const DeliveriesTab = (props: DeliveriesTabProps) => {
  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const [items, setItems] = createSignal<NotificationDelivery[]>([])
  const [total, setTotal] = createSignal(0)
  const [page, setPage] = createSignal(1)
  const [loaded, setLoaded] = createSignal(false)

  const channelMap = createMemo(() => {
    const map = new Map<number, NotificationChannel>()
    for (const ch of props.channels) {
      map.set(ch.id, ch)
    }
    return map
  })

  const statusCounts = createMemo(() => {
    let pending = 0
    let sent = 0
    let failed = 0
    for (const item of items()) {
      if (item.status === "pending") pending++
      else if (item.status === "sent") sent++
      else if (item.status === "failed") failed++
    }
    return { pending, sent, failed }
  })

  createEffect(() => {
    props.onFailedCountChange?.(statusCounts().failed)
  })

  const [loading, fetchList] = useFetch(
    (targetPage: number): PResp<DeliveryListData> =>
      notificationApi.listDeliveries(targetPage, PER_PAGE),
  )
  const [retryingId, retryReq] = useListFetch((id: number): PEmptyResp =>
    notificationApi.retryDelivery(id),
  )

  const loadList = async (targetPage = page()) => {
    const resp = await fetchList(targetPage)
    handleResp(resp, (data) => {
      setItems(data?.content ?? [])
      setTotal(data?.total ?? 0)
      setPage(targetPage)
      setLoaded(true)
    })
  }

  void loadList(1)

  createEffect(
    on(
      () => props.refreshSignal,
      () => {
        void loadList(page())
      },
      { defer: true },
    ),
  )

  const handleRetry = async (item: NotificationDelivery) => {
    const resp = await retryReq(item.id)
    handleResp(resp, () => {
      notify.success(
        tx(
          `已提交投递 #${item.id} 重试`,
          `Retry queued for delivery #${item.id}`,
        ),
      )
      void loadList(page())
    })
  }

  const channelName = (id: number) => {
    const ch = channelMap().get(id)
    return ch ? ch.name : `#${id}`
  }

  return (
    <VStack w="$full" spacing="$4" alignItems="stretch">
      <Flex
        justifyContent="space-between"
        alignItems={{ "@initial": "stretch", "@sm": "center" }}
        direction={{ "@initial": "column", "@sm": "row" }}
        gap="$3"
      >
        <VStack alignItems="start" spacing="$0_5">
          <Heading size="sm">{tx("投递记录", "Delivery logs")}</Heading>
          <HStack spacing="$2" wrap="wrap">
            <Badge colorScheme="neutral">
              {tx(`总计 ${total()}`, `Total ${total()}`)}
            </Badge>
            <Show when={statusCounts().pending > 0}>
              <Badge colorScheme="info">
                {tx(
                  `本页等待 ${statusCounts().pending}`,
                  `Pending ${statusCounts().pending}`,
                )}
              </Badge>
            </Show>
            <Show when={statusCounts().sent > 0}>
              <Badge colorScheme="success">
                {tx(
                  `本页成功 ${statusCounts().sent}`,
                  `Sent ${statusCounts().sent}`,
                )}
              </Badge>
            </Show>
            <Show when={statusCounts().failed > 0}>
              <Badge colorScheme="danger">
                {tx(
                  `本页失败 ${statusCounts().failed}`,
                  `Failed ${statusCounts().failed}`,
                )}
              </Badge>
            </Show>
          </HStack>
        </VStack>

        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          leftIcon={<BsArrowClockwise />}
          loading={Boolean(loading())}
          onClick={() => void loadList(page())}
        >
          {tx("刷新", "Refresh")}
        </Button>
      </Flex>

      <Show
        when={loaded() || !loading()}
        fallback={
          <Box
            p="$10"
            rounded="$xl"
            border={`1px solid ${borderColor()}`}
            bg={cardBg()}
            textAlign="center"
          >
            <Spinner size="md" color="$info9" />
          </Box>
        }
      >
        <Show
          when={items().length > 0}
          fallback={
            <VStack
              w="$full"
              p="$10"
              spacing="$2"
              rounded="$xl"
              border={`1px dashed ${borderColor()}`}
              bg={subtleBg()}
            >
              <Icon as={BsSend} boxSize="$8" color="$neutral9" />
              <Heading size="sm" color="$neutral11">
                {tx("暂无投递记录", "No delivery logs yet")}
              </Heading>
              <Text fontSize="$sm" color="$neutral10">
                {tx(
                  "触发外部渠道推送后，每次投递状态与错误信息会记录在此。",
                  "Outbound channel attempts and errors will be recorded here.",
                )}
              </Text>
            </VStack>
          }
        >
          <Box
            w="$full"
            rounded="$xl"
            border={`1px solid ${borderColor()}`}
            bg={cardBg()}
            overflowX="auto"
            shadow="$sm"
          >
            <Table highlightOnHover dense>
              <Thead>
                <Tr>
                  <Th>ID</Th>
                  <Th>{tx("通知 ID", "Notification")}</Th>
                  <Th>{tx("渠道", "Channel")}</Th>
                  <Th>{tx("状态", "Status")}</Th>
                  <Th>{tx("尝试次数", "Attempts")}</Th>
                  <Th>{tx("错误信息", "Error")}</Th>
                  <Th>{tx("更新时间", "Updated")}</Th>
                  <Th>{tx("操作", "Actions")}</Th>
                </Tr>
              </Thead>
              <Tbody>
                <For each={items()}>
                  {(item) => (
                    <Tr>
                      <Td fontFamily="monospace">#{item.id}</Td>
                      <Td fontFamily="monospace">#{item.notification_id}</Td>
                      <Td>{channelName(item.channel_id)}</Td>
                      <Td>
                        <Badge
                          colorScheme={deliveryStatusColorScheme(item.status)}
                        >
                          {deliveryStatusLabel(item.status)}
                        </Badge>
                      </Td>
                      <Td>{item.attempts}</Td>
                      <Td maxW="320px">
                        <Text
                          fontSize="$xs"
                          color={item.error ? "$danger11" : "$neutral10"}
                          css={{
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {item.error || "-"}
                        </Text>
                      </Td>
                      <Td
                        fontSize="$xs"
                        color="$neutral11"
                        css={{ whiteSpace: "nowrap" }}
                      >
                        {formatNotificationTime(item.updated_at)}
                      </Td>
                      <Td>
                        <Button
                          size="xs"
                          variant="outline"
                          colorScheme={
                            item.status === "failed" ? "danger" : "neutral"
                          }
                          leftIcon={<BsArrowRepeat />}
                          disabled={item.status === "sent"}
                          loading={retryingId() === item.id}
                          onClick={() => void handleRetry(item)}
                        >
                          {tx("重试", "Retry")}
                        </Button>
                      </Td>
                    </Tr>
                  )}
                </For>
              </Tbody>
            </Table>
          </Box>

          <PaginationBar
            total={total()}
            page={page()}
            perPage={PER_PAGE}
            loading={Boolean(loading())}
            onPageChange={(next) => void loadList(next)}
          />
        </Show>
      </Show>
    </VStack>
  )
}
