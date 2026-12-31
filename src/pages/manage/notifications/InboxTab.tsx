import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Select,
  SelectContent,
  SelectIcon,
  SelectListbox,
  SelectOption,
  SelectOptionIndicator,
  SelectOptionText,
  SelectTrigger,
  SelectValue,
  Spinner,
  Switch as HopeSwitch,
  Text,
  useColorModeValue,
  VStack,
} from "@hope-ui/solid"
import {
  BsArrowClockwise,
  BsBoxArrowUpRight,
  BsCheck2All,
  BsCheckCircleFill,
  BsExclamationTriangleFill,
  BsInbox,
  BsInfoCircleFill,
  BsXCircleFill,
} from "solid-icons/bs"
import {
  createEffect,
  createSignal,
  For,
  Match,
  on,
  Show,
  Switch,
} from "solid-js"
import { useFetch, useListFetch, useRouter } from "~/hooks"
import type { PEmptyResp, PResp } from "~/types"
import { handleResp, notify } from "~/utils"
import { DeletePopover } from "../common/DeletePopover"
import { notificationApi } from "./api"
import {
  embyKeepaliveHref,
  formatNotificationTime,
  levelColorScheme,
} from "./helpers"
import { eventLabel, levelLabel, sourceLabel, tx } from "./i18n"
import { PaginationBar } from "./PaginationBar"
import { refreshUnreadCount, syncUnreadCount } from "./state"
import {
  NOTIFICATION_LEVELS,
  NOTIFICATION_SOURCES,
  type NotificationItem,
  type NotificationListData,
} from "./types"

const PER_PAGE = 20

const LevelIcon = (props: { level: string }) => {
  return (
    <Switch fallback={<Icon as={BsInfoCircleFill} color="$info9" />}>
      <Match when={props.level === "success"}>
        <Icon as={BsCheckCircleFill} color="$success9" />
      </Match>
      <Match when={props.level === "warning"}>
        <Icon as={BsExclamationTriangleFill} color="$warning9" />
      </Match>
      <Match when={props.level === "error"}>
        <Icon as={BsXCircleFill} color="$danger9" />
      </Match>
    </Switch>
  )
}

export interface InboxTabProps {
  refreshSignal: number
}

export const InboxTab = (props: InboxTabProps) => {
  const { to } = useRouter()
  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")
  const unreadBg = useColorModeValue("$info2", "$info3")
  const unreadBorder = useColorModeValue("$info7", "$info8")

  const [items, setItems] = createSignal<NotificationItem[]>([])
  const [total, setTotal] = createSignal(0)
  const [unread, setUnread] = createSignal(0)
  const [page, setPage] = createSignal(1)
  const [level, setLevel] = createSignal("")
  const [source, setSource] = createSignal("")
  const [unreadOnly, setUnreadOnly] = createSignal(false)
  const [loaded, setLoaded] = createSignal(false)

  const [loading, fetchList] = useFetch(
    (targetPage: number): PResp<NotificationListData> =>
      notificationApi.list({
        page: targetPage,
        per_page: PER_PAGE,
        level: level(),
        unread: unreadOnly(),
        source: source(),
      }),
  )

  const [markingAll, markAllReq] = useFetch((): PEmptyResp =>
    notificationApi.read(0),
  )
  const [markingId, markOneReq] = useListFetch((id: number): PEmptyResp =>
    notificationApi.read(id),
  )
  const [deletingId, deleteOneReq] = useListFetch((id: number): PEmptyResp =>
    notificationApi.delete(id),
  )

  const loadList = async (targetPage = page()) => {
    const resp = await fetchList(targetPage)
    handleResp(resp, (data) => {
      setItems(data?.content ?? [])
      setTotal(data?.total ?? 0)
      const u = data?.unread ?? 0
      setUnread(u)
      syncUnreadCount(u)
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

  const handleMarkRead = async (item: NotificationItem) => {
    const resp = await markOneReq(item.id)
    handleResp(resp, () => {
      notify.success(tx("已标记为已读", "Marked as read"))
      void loadList(page())
      void refreshUnreadCount()
    })
  }

  const handleMarkAllRead = async () => {
    const resp = await markAllReq()
    handleResp(resp, () => {
      notify.success(tx("已全部标记为已读", "All notifications marked as read"))
      void loadList(1)
      void refreshUnreadCount()
    })
  }

  const handleDelete = async (item: NotificationItem) => {
    const resp = await deleteOneReq(item.id)
    handleResp(resp, () => {
      notify.success(tx("通知已删除", "Notification deleted"))
      const nextPage = items().length <= 1 && page() > 1 ? page() - 1 : page()
      void loadList(nextPage)
      void refreshUnreadCount()
    })
  }

  const applyFilter = (updater: () => void) => {
    updater()
    void loadList(1)
  }

  return (
    <VStack w="$full" spacing="$4" alignItems="stretch">
      <Box
        w="$full"
        p="$4"
        rounded="$xl"
        border={`1px solid ${borderColor()}`}
        bg={cardBg()}
        shadow="$sm"
      >
        <Flex
          justifyContent="space-between"
          alignItems={{ "@initial": "stretch", "@lg": "center" }}
          direction={{ "@initial": "column", "@lg": "row" }}
          gap="$3"
        >
          <HStack spacing="$3" wrap="wrap" alignItems="center">
            <Box minW="140px">
              <Select
                size="sm"
                value={level()}
                onChange={(val) => applyFilter(() => setLevel(String(val)))}
              >
                <SelectTrigger>
                  <SelectValue />
                  <SelectIcon />
                </SelectTrigger>
                <SelectContent>
                  <SelectListbox>
                    <SelectOption value="">
                      <SelectOptionText>
                        {tx("全部级别", "All levels")}
                      </SelectOptionText>
                      <SelectOptionIndicator />
                    </SelectOption>
                    <For each={NOTIFICATION_LEVELS}>
                      {(lvl) => (
                        <SelectOption value={lvl}>
                          <SelectOptionText>{levelLabel(lvl)}</SelectOptionText>
                          <SelectOptionIndicator />
                        </SelectOption>
                      )}
                    </For>
                  </SelectListbox>
                </SelectContent>
              </Select>
            </Box>

            <Box minW="140px">
              <Select
                size="sm"
                value={source()}
                onChange={(val) => applyFilter(() => setSource(String(val)))}
              >
                <SelectTrigger>
                  <SelectValue />
                  <SelectIcon />
                </SelectTrigger>
                <SelectContent>
                  <SelectListbox>
                    <SelectOption value="">
                      <SelectOptionText>
                        {tx("全部来源", "All sources")}
                      </SelectOptionText>
                      <SelectOptionIndicator />
                    </SelectOption>
                    <For each={NOTIFICATION_SOURCES}>
                      {(src) => (
                        <SelectOption value={src}>
                          <SelectOptionText>
                            {sourceLabel(src)}
                          </SelectOptionText>
                          <SelectOptionIndicator />
                        </SelectOption>
                      )}
                    </For>
                  </SelectListbox>
                </SelectContent>
              </Select>
            </Box>

            <HStack spacing="$2" pl="$1">
              <HopeSwitch
                size="sm"
                checked={unreadOnly()}
                onChange={(e: { currentTarget: HTMLInputElement }) =>
                  applyFilter(() =>
                    setUnreadOnly(Boolean(e.currentTarget?.checked)),
                  )
                }
              />
              <Text fontSize="$sm">{tx("仅看未读", "Unread only")}</Text>
            </HStack>
          </HStack>

          <HStack spacing="$2" wrap="wrap">
            <Badge colorScheme={unread() > 0 ? "info" : "neutral"}>
              {tx(`未读 ${unread()}`, `${unread()} unread`)}
            </Badge>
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
            <Button
              size="sm"
              colorScheme="info"
              leftIcon={<BsCheck2All />}
              disabled={unread() <= 0}
              loading={Boolean(markingAll())}
              onClick={() => void handleMarkAllRead()}
            >
              {tx("全部已读", "Mark all read")}
            </Button>
          </HStack>
        </Flex>
      </Box>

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
              <Icon as={BsInbox} boxSize="$8" color="$neutral9" />
              <Heading size="sm" color="$neutral11">
                {unreadOnly()
                  ? tx("暂无未读通知", "No unread notifications")
                  : tx("暂无通知记录", "No notifications yet")}
              </Heading>
              <Text fontSize="$sm" color="$neutral10">
                {tx(
                  "当保活任务产生匹配规则的事件时，消息会出现在这里。",
                  "Events matching your rules will appear here automatically.",
                )}
              </Text>
            </VStack>
          }
        >
          <VStack w="$full" spacing="$3" alignItems="stretch">
            <For each={items()}>
              {(item) => (
                <Box
                  w="$full"
                  p="$4"
                  rounded="$xl"
                  border={`1px solid ${item.read ? borderColor() : unreadBorder()}`}
                  bg={item.read ? cardBg() : unreadBg()}
                  shadow="$sm"
                  transition="background-color 0.15s ease, border-color 0.15s ease"
                >
                  <Flex
                    justifyContent="space-between"
                    alignItems={{ "@initial": "stretch", "@md": "start" }}
                    direction={{ "@initial": "column", "@md": "row" }}
                    gap="$3"
                  >
                    <VStack alignItems="start" spacing="$2" flex="1" minW="0">
                      <HStack spacing="$2" wrap="wrap" alignItems="center">
                        <Show when={!item.read}>
                          <Box
                            boxSize="$2"
                            rounded="$full"
                            bg="$info9"
                            flexShrink={0}
                            aria-label="unread"
                          />
                        </Show>
                        <LevelIcon level={item.level} />
                        <Text
                          fontWeight={item.read ? "$medium" : "$semibold"}
                          fontSize="$md"
                        >
                          {item.title || eventLabel(item.event)}
                        </Text>
                        <Badge colorScheme={levelColorScheme(item.level)}>
                          {levelLabel(item.level)}
                        </Badge>
                        <Badge colorScheme="neutral" variant="outline">
                          {sourceLabel(item.source)}
                        </Badge>
                        <Badge colorScheme="neutral">
                          {eventLabel(item.event)}
                        </Badge>
                        <Show when={item.count > 1}>
                          <Badge colorScheme="warning">×{item.count}</Badge>
                        </Show>
                      </HStack>

                      <Show when={item.message}>
                        <Text
                          fontSize="$sm"
                          color="$neutral11"
                          css={{
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {item.message}
                        </Text>
                      </Show>

                      <HStack
                        spacing="$3"
                        wrap="wrap"
                        fontSize="$xs"
                        color="$neutral10"
                      >
                        <Text>
                          {tx("创建：", "Created: ")}
                          {formatNotificationTime(item.created_at)}
                        </Text>
                        <Show
                          when={
                            item.updated_at &&
                            item.updated_at !== item.created_at
                          }
                        >
                          <Text>
                            {tx("更新：", "Updated: ")}
                            {formatNotificationTime(item.updated_at)}
                          </Text>
                        </Show>
                        <Show when={item.storage_id > 0}>
                          <Text>
                            {tx(
                              `存储 ID：#${item.storage_id}`,
                              `Storage #${item.storage_id}`,
                            )}
                          </Text>
                        </Show>
                      </HStack>
                    </VStack>

                    <HStack
                      spacing="$2"
                      wrap="wrap"
                      justifyContent={{
                        "@initial": "flex-start",
                        "@md": "flex-end",
                      }}
                      flexShrink={0}
                    >
                      <Show when={item.storage_id > 0}>
                        <Button
                          size="xs"
                          variant="outline"
                          colorScheme="accent"
                          rightIcon={<BsBoxArrowUpRight />}
                          onClick={() => to(embyKeepaliveHref(item.storage_id))}
                        >
                          {tx("查看保活", "Keep-alive")}
                        </Button>
                      </Show>
                      <Show when={!item.read}>
                        <Button
                          size="xs"
                          variant="subtle"
                          colorScheme="info"
                          loading={markingId() === item.id}
                          onClick={() => void handleMarkRead(item)}
                        >
                          {tx("标记已读", "Mark read")}
                        </Button>
                      </Show>
                      <Box
                        css={{
                          "& > button": {
                            height: "1.5rem",
                            fontSize: "0.75rem",
                            paddingInline: "0.6rem",
                          },
                        }}
                      >
                        <DeletePopover
                          name={item.title || `#${item.id}`}
                          loading={deletingId() === item.id}
                          onClick={() => void handleDelete(item)}
                        />
                      </Box>
                    </HStack>
                  </Flex>
                </Box>
              )}
            </For>
          </VStack>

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
