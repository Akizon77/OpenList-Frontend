import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  VStack,
} from "@hope-ui/solid"
import {
  BsArrowClockwise,
  BsBellFill,
  BsInbox,
  BsSend,
  BsSliders,
} from "solid-icons/bs"
import { createSignal, Show } from "solid-js"
import { useFetch, useT, useTitle } from "~/hooks"
import type { PResp } from "~/types"
import { handleResp } from "~/utils"
import { notificationApi } from "./api"
import { ChannelsTab } from "./ChannelsTab"
import { DeliveriesTab } from "./DeliveriesTab"
import { tx } from "./i18n"
import { InboxTab } from "./InboxTab"
import { RulesTab } from "./RulesTab"
import { refreshUnreadCount, unreadCount } from "./state"
import type { NotificationChannel } from "./types"

const Center = () => {
  const t = useT()
  useTitle(
    () => `${tx("通知中心", "Notification Center")} | ${t("manage.title")}`,
  )

  const [tabIndex, setTabIndex] = createSignal(0)
  const [channels, setChannels] = createSignal<NotificationChannel[]>([])
  const [rulesDirty, setRulesDirty] = createSignal(false)
  const [failedDeliveries, setFailedDeliveries] = createSignal(0)
  const [refreshSignal, setRefreshSignal] = createSignal(0)

  const [channelsLoading, fetchChannels] = useFetch(
    (): PResp<NotificationChannel[]> => notificationApi.listChannels(),
  )

  const loadChannels = async () => {
    const resp = await fetchChannels()
    handleResp(resp, (data) => {
      setChannels(data ?? [])
    })
  }

  void loadChannels()
  void refreshUnreadCount()

  const handleRefreshAll = () => {
    setRefreshSignal((v) => v + 1)
    void loadChannels()
    void refreshUnreadCount()
  }

  return (
    <VStack w="$full" spacing="$4" alignItems="stretch">
      <Flex
        justifyContent="space-between"
        alignItems={{ "@initial": "start", "@sm": "center" }}
        direction={{ "@initial": "column", "@sm": "row" }}
        gap="$2"
      >
        <VStack alignItems="start" spacing="$0_5">
          <HStack spacing="$2">
            <Icon as={BsBellFill} color="$info9" boxSize="$5" />
            <Heading size="lg">{tx("通知中心", "Notification Center")}</Heading>
          </HStack>
          <Text fontSize="$sm" color="$neutral11">
            {tx(
              "集中管理站内通知、Telegram/Webhook 推送渠道、事件规则与投递记录",
              "Manage inbox alerts, Telegram/Webhook channels, event rules, and delivery logs",
            )}
          </Text>
        </VStack>

        <HStack spacing="$2" wrap="wrap">
          <Badge colorScheme={unreadCount() > 0 ? "info" : "neutral"}>
            {tx(`未读 ${unreadCount()}`, `${unreadCount()} unread`)}
          </Badge>
          <Badge colorScheme="neutral" variant="outline">
            {tx(`${channels().length} 个渠道`, `${channels().length} channels`)}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            leftIcon={<BsArrowClockwise />}
            onClick={handleRefreshAll}
          >
            {tx("全部刷新", "Refresh all")}
          </Button>
        </HStack>
      </Flex>

      <Tabs keepAlive index={tabIndex()} onChange={setTabIndex} w="$full">
        <TabList
          overflowX="auto"
          css={{
            "& [role=tab]": { whiteSpace: "nowrap", flexShrink: 0 },
            "@media(max-width: 600px)": {
              "& [role=tab]": { paddingInline: "9px", fontSize: "14px" },
              "& [role=tab] svg, & [role=tab] .hope-badge": { display: "none" },
            },
          }}
        >
          <Tab>
            <HStack spacing="$1_5">
              <Icon as={BsInbox} />
              <Text>{tx("收件箱", "Inbox")}</Text>
              <Show when={unreadCount() > 0}>
                <Badge colorScheme="info">{unreadCount()}</Badge>
              </Show>
            </HStack>
          </Tab>
          <Tab>
            <HStack spacing="$1_5">
              <Icon as={BsSend} />
              <Text>{tx("推送渠道", "Channels")}</Text>
              <Show when={channels().length > 0}>
                <Badge colorScheme="neutral">{channels().length}</Badge>
              </Show>
            </HStack>
          </Tab>
          <Tab>
            <HStack spacing="$1_5">
              <Icon as={BsSliders} />
              <Text>{tx("通知规则", "Rules")}</Text>
              <Show when={rulesDirty()}>
                <Box boxSize="$2" rounded="$full" bg="$warning9" />
              </Show>
            </HStack>
          </Tab>
          <Tab>
            <HStack spacing="$1_5">
              <Text>{tx("投递记录", "Deliveries")}</Text>
              <Show when={failedDeliveries() > 0}>
                <Badge colorScheme="danger">{failedDeliveries()}</Badge>
              </Show>
            </HStack>
          </Tab>
        </TabList>

        <TabPanel px="0" pt="$4">
          <InboxTab refreshSignal={refreshSignal()} />
        </TabPanel>

        <TabPanel px="0" pt="$4">
          <ChannelsTab
            channels={channels()}
            loading={Boolean(channelsLoading())}
            onReload={loadChannels}
          />
        </TabPanel>

        <TabPanel px="0" pt="$4">
          <RulesTab
            channels={channels()}
            refreshSignal={refreshSignal()}
            onDirtyChange={setRulesDirty}
          />
        </TabPanel>

        <TabPanel px="0" pt="$4">
          <DeliveriesTab
            channels={channels()}
            refreshSignal={refreshSignal()}
            onFailedCountChange={setFailedDeliveries}
          />
        </TabPanel>
      </Tabs>
    </VStack>
  )
}

export default Center
