import {
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  Heading,
  HStack,
  Input,
  Spinner,
  Switch as HopeSwitch,
  Text,
  useColorModeValue,
  VStack,
} from "@hope-ui/solid"
import { BsArrowClockwise } from "solid-icons/bs"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"
import { useFetch } from "~/hooks"
import type { PEmptyResp, PResp } from "~/types"
import { handleResp, notify } from "~/utils"
import { notificationApi } from "./api"
import { defaultRuleForEvent, normalizeRules } from "./helpers"
import { channelTypeLabel, eventDesc, eventLabel, tx } from "./i18n"
import {
  NOTIFICATION_EVENTS,
  type NotificationChannel,
  type NotificationRule,
} from "./types"

export interface RulesTabProps {
  channels: NotificationChannel[]
  refreshSignal: number
  onDirtyChange?: (dirty: boolean) => void
}

export const RulesTab = (props: RulesTabProps) => {
  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const [savedSnapshot, setSavedSnapshot] = createSignal<string>("")
  const [rules, setRules] = createSignal<NotificationRule[]>(normalizeRules([]))
  const [loaded, setLoaded] = createSignal(false)

  const [loading, fetchRules] = useFetch((): PResp<NotificationRule[]> =>
    notificationApi.listRules(),
  )
  const [saving, saveReq] = useFetch(
    (payload: NotificationRule[]): PEmptyResp =>
      notificationApi.saveRules(payload),
  )

  const isDirty = createMemo(
    () => loaded() && JSON.stringify(rules()) !== savedSnapshot(),
  )

  createEffect(() => {
    props.onDirtyChange?.(isDirty())
  })

  const loadRules = async () => {
    const resp = await fetchRules()
    handleResp(resp, (data) => {
      const normalized = normalizeRules(data)
      setRules(normalized)
      setSavedSnapshot(JSON.stringify(normalized))
      setLoaded(true)
    })
  }

  void loadRules()

  createEffect(
    on(
      () => props.refreshSignal,
      () => {
        if (!isDirty()) void loadRules()
      },
      { defer: true },
    ),
  )

  const updateRule = (
    event: string,
    updater: (rule: NotificationRule) => NotificationRule,
  ) => {
    setRules((prev) =>
      prev.map((rule) => (rule.event === event ? updater(rule) : rule)),
    )
  }

  const toggleChannel = (
    event: string,
    channelId: number,
    checked: boolean,
  ) => {
    updateRule(event, (rule) => {
      const next = new Set(rule.channel_ids)
      if (checked) next.add(channelId)
      else next.delete(channelId)
      return { ...rule, channel_ids: [...next].sort((a, b) => a - b) }
    })
  }

  const handleRestoreDefaults = () => {
    setRules(NOTIFICATION_EVENTS.map((ev) => defaultRuleForEvent(ev)))
    notify.info(
      tx(
        "已恢复默认规则，点击「保存规则」后生效",
        "Defaults loaded — click Save rules to apply",
      ),
    )
  }

  const handleReset = () => {
    if (!savedSnapshot()) return
    setRules(JSON.parse(savedSnapshot()) as NotificationRule[])
  }

  const handleSave = async () => {
    const normalized = normalizeRules(rules())
    const resp = await saveReq(normalized)
    handleResp(resp, () => {
      setRules(normalized)
      setSavedSnapshot(JSON.stringify(normalized))
      notify.success(tx("通知规则已保存", "Notification rules saved"))
    })
  }

  return (
    <VStack w="$full" spacing="$4" alignItems="stretch">
      <Flex
        justifyContent="space-between"
        alignItems={{ "@initial": "stretch", "@md": "center" }}
        direction={{ "@initial": "column", "@md": "row" }}
        gap="$3"
      >
        <VStack alignItems="start" spacing="$0_5">
          <HStack spacing="$2">
            <Heading size="sm">
              {tx("事件通知规则", "Event notification rules")}
            </Heading>
            <Show when={isDirty()}>
              <Badge colorScheme="warning">
                {tx("未保存更改", "Unsaved changes")}
              </Badge>
            </Show>
          </HStack>
          <Text fontSize="$sm" color="$neutral11">
            {tx(
              "为每类事件单独控制站内信、外部推送、冷却间隔和目标渠道。不勾选具体渠道表示推送到全部已启用渠道。",
              "Configure inbox, push, cooldown interval, and target channels per event. Selecting no channels sends to all enabled channels.",
            )}
          </Text>
        </VStack>

        <HStack spacing="$2" wrap="wrap">
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            leftIcon={<BsArrowClockwise />}
            loading={Boolean(loading())}
            onClick={() => void loadRules()}
          >
            {tx("刷新", "Refresh")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            onClick={handleRestoreDefaults}
          >
            {tx("默认规则", "Defaults")}
          </Button>
          <Show when={isDirty()}>
            <Button
              size="sm"
              variant="ghost"
              colorScheme="neutral"
              onClick={handleReset}
            >
              {tx("撤销", "Revert")}
            </Button>
          </Show>
          <Button
            size="sm"
            colorScheme="info"
            loading={Boolean(saving())}
            disabled={!loaded()}
            onClick={() => void handleSave()}
          >
            {tx("保存规则", "Save rules")}
          </Button>
        </HStack>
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
        <VStack w="$full" spacing="$3" alignItems="stretch">
          <For each={rules()}>
            {(rule) => (
              <Box
                p="$4"
                rounded="$xl"
                border={`1px solid ${borderColor()}`}
                bg={cardBg()}
                shadow="$sm"
              >
                <VStack alignItems="stretch" spacing="$3">
                  <Flex
                    justifyContent="space-between"
                    alignItems={{ "@initial": "stretch", "@lg": "center" }}
                    direction={{ "@initial": "column", "@lg": "row" }}
                    gap="$3"
                  >
                    <VStack alignItems="start" spacing="$0_5" flex="1" minW="0">
                      <HStack spacing="$2" wrap="wrap">
                        <Text fontWeight="$semibold">
                          {eventLabel(rule.event)}
                        </Text>
                        <Badge colorScheme="neutral" variant="outline">
                          {rule.event}
                        </Badge>
                      </HStack>
                      <Text fontSize="$xs" color="$neutral11">
                        {eventDesc(rule.event)}
                      </Text>
                    </VStack>

                    <HStack spacing="$5" wrap="wrap" alignItems="center">
                      <HStack spacing="$2">
                        <Text fontSize="$sm">{tx("站内信", "Inbox")}</Text>
                        <HopeSwitch
                          size="sm"
                          checked={rule.inbox}
                          onChange={(e: { currentTarget: HTMLInputElement }) =>
                            updateRule(rule.event, (prev) => ({
                              ...prev,
                              inbox: Boolean(e.currentTarget?.checked),
                            }))
                          }
                        />
                      </HStack>

                      <HStack spacing="$2">
                        <Text fontSize="$sm">{tx("推送", "Push")}</Text>
                        <HopeSwitch
                          size="sm"
                          checked={rule.push}
                          onChange={(e: { currentTarget: HTMLInputElement }) =>
                            updateRule(rule.event, (prev) => ({
                              ...prev,
                              push: Boolean(e.currentTarget?.checked),
                            }))
                          }
                        />
                      </HStack>

                      <HStack spacing="$2">
                        <Text fontSize="$sm" css={{ whiteSpace: "nowrap" }}>
                          {tx("冷却(小时)", "Cooldown (h)")}
                        </Text>
                        <Input
                          size="sm"
                          type="number"
                          min="0"
                          step="1"
                          w="76px"
                          value={String(rule.interval_hours)}
                          onInput={(e) => {
                            const parsed = Number(e.currentTarget.value)
                            updateRule(rule.event, (prev) => ({
                              ...prev,
                              interval_hours:
                                Number.isFinite(parsed) && parsed >= 0
                                  ? parsed
                                  : 0,
                            }))
                          }}
                        />
                      </HStack>
                    </HStack>
                  </Flex>

                  <Show when={rule.push}>
                    <Box p="$3" rounded="$lg" bg={subtleBg()}>
                      <Flex
                        justifyContent="space-between"
                        alignItems={{ "@initial": "start", "@sm": "center" }}
                        direction={{ "@initial": "column", "@sm": "row" }}
                        gap="$2"
                        mb={props.channels.length > 0 ? "$2" : "0"}
                      >
                        <Text
                          fontSize="$xs"
                          fontWeight="$medium"
                          color="$neutral11"
                        >
                          {tx("推送渠道范围", "Target channels")}
                        </Text>
                        <Badge
                          colorScheme={
                            rule.channel_ids.length === 0 ? "info" : "accent"
                          }
                        >
                          {rule.channel_ids.length === 0
                            ? tx("全部已启用渠道", "All enabled channels")
                            : tx(
                                `已选 ${rule.channel_ids.length} 个渠道`,
                                `${rule.channel_ids.length} selected`,
                              )}
                        </Badge>
                      </Flex>

                      <Show
                        when={props.channels.length > 0}
                        fallback={
                          <Text fontSize="$xs" color="$neutral10">
                            {tx(
                              "当前暂无已配置渠道，请先前往「渠道」页添加。",
                              "No channels configured yet. Add one in the Channels tab.",
                            )}
                          </Text>
                        }
                      >
                        <HStack spacing="$4" wrap="wrap">
                          <For each={props.channels}>
                            {(ch) => (
                              <Checkbox
                                size="sm"
                                checked={rule.channel_ids.includes(ch.id)}
                                onChange={(e: {
                                  currentTarget: HTMLInputElement
                                }) =>
                                  toggleChannel(
                                    rule.event,
                                    ch.id,
                                    Boolean(e.currentTarget?.checked),
                                  )
                                }
                              >
                                <HStack spacing="$1_5">
                                  <Text fontSize="$xs">{ch.name}</Text>
                                  <Badge
                                    variant="outline"
                                    colorScheme={
                                      ch.enabled ? "neutral" : "warning"
                                    }
                                  >
                                    {channelTypeLabel(ch.type)}
                                    {!ch.enabled ? tx(" · 停用", " · Off") : ""}
                                  </Badge>
                                </HStack>
                              </Checkbox>
                            )}
                          </For>
                        </HStack>
                      </Show>
                    </Box>
                  </Show>
                </VStack>
              </Box>
            )}
          </For>
        </VStack>
      </Show>
    </VStack>
  )
}
