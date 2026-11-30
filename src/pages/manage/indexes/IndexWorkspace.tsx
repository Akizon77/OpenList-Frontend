import {
  Badge,
  Box,
  Flex,
  Heading,
  HStack,
  Spinner,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  VStack,
} from "@hope-ui/solid"
import { createMemo, createSignal, Show } from "solid-js"
import { useFetch, useManageTitle } from "~/hooks"
import { Group, PResp, SettingItem } from "~/types"
import { handleResp, r } from "~/utils"
import CacheWarmupPanel from "./CacheWarmupPanel"
import { engineLabel, tx } from "./i18n"
import IndexDashboard from "./IndexDashboard"
import IndexSettingsPanel from "./IndexSettingsPanel"

const IndexWorkspace = () => {
  useManageTitle("manage.sidemenu.indexes")

  const [tabIndex, setTabIndex] = createSignal(0)
  const [settings, setSettings] = createSignal<SettingItem[]>([])
  const [settingsLoaded, setSettingsLoaded] = createSignal(false)
  const [settingsDirty, setSettingsDirty] = createSignal(false)
  const [refreshVersion, setRefreshVersion] = createSignal(0)
  const [indexState, setIndexState] = createSignal({
    running: false,
    errorCount: 0,
  })
  const [warmupRunning, setWarmupRunning] = createSignal(false)

  const [settingsLoading, fetchSettings] = useFetch((): PResp<SettingItem[]> =>
    r.get(`/admin/setting/list?group=${Group.INDEX}`),
  )

  const reloadSettings = async () => {
    const resp = await fetchSettings()
    handleResp<SettingItem[]>(resp, (data) => {
      setSettings(data)
      setSettingsLoaded(true)
    })
  }
  void reloadSettings()

  const searchEngine = createMemo(() => {
    if (!settingsLoaded()) return ""
    return (
      settings().find((item) => item.key === "search_index")?.value ?? "none"
    )
  })
  const autoUpdateEnabled = createMemo(
    () =>
      settings().find((item) => item.key === "auto_update_index")?.value ===
      "true",
  )
  const maxDepth = createMemo(() => {
    const parsed = parseInt(
      settings().find((item) => item.key === "max_index_depth")?.value ?? "20",
      10,
    )
    return Number.isFinite(parsed) ? parsed : 20
  })

  const handleSettingsSaved = (savedItems: SettingItem[]) => {
    setSettings(savedItems)
    setSettingsLoaded(true)
    setRefreshVersion((v) => v + 1)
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
          <Heading size="lg">{tx("搜索与索引", "Search & Indexes")}</Heading>
          <Text fontSize="$sm" color="$neutral11">
            {tx(
              "构建或更新本地搜索索引，配置索引引擎，或按需预热目录缓存",
              "Build and monitor local search indexes, configure the engine, or warm up directory caches",
            )}
          </Text>
        </VStack>
        <Show when={settingsLoaded()}>
          <HStack spacing="$2" wrap="wrap">
            <Badge colorScheme={searchEngine() === "none" ? "neutral" : "info"}>
              {tx("引擎：", "Engine: ")}
              {engineLabel(searchEngine())}
            </Badge>
          </HStack>
        </Show>
      </Flex>

      <Tabs keepAlive index={tabIndex()} onChange={setTabIndex} w="$full">
        <TabList overflowX="auto">
          <Tab>
            <HStack spacing="$1_5">
              <Text>{tx("搜索索引", "Search Index")}</Text>
              <Show when={indexState().running}>
                <Spinner size="xs" color="$info9" />
              </Show>
              <Show when={!indexState().running && indexState().errorCount > 0}>
                <Badge colorScheme="warning">{indexState().errorCount}</Badge>
              </Show>
            </HStack>
          </Tab>
          <Tab>
            <HStack spacing="$1_5">
              <Text>{tx("索引设置", "Index Settings")}</Text>
              <Show when={settingsDirty()}>
                <Box boxSize="$2" rounded="$full" bg="$warning9" />
              </Show>
              <Show when={!settingsDirty() && searchEngine() === "none"}>
                <Badge colorScheme="neutral">{tx("未开启", "Off")}</Badge>
              </Show>
            </HStack>
          </Tab>
          <Tab>
            <HStack spacing="$1_5">
              <Text>{tx("目录预热（高级）", "Cache Warm-up (Advanced)")}</Text>
              <Show when={warmupRunning()}>
                <Spinner size="xs" color="$info9" />
              </Show>
            </HStack>
          </Tab>
        </TabList>

        <TabPanel px="0" pt="$4">
          <IndexDashboard
            searchEngine={searchEngine()}
            autoUpdateEnabled={autoUpdateEnabled()}
            maxDepth={maxDepth()}
            refreshVersion={refreshVersion()}
            onOpenSettings={() => setTabIndex(1)}
            onStateChange={setIndexState}
          />
        </TabPanel>

        <TabPanel px="0" pt="$4">
          <IndexSettingsPanel
            settings={settings()}
            loading={Boolean(settingsLoading())}
            onReload={reloadSettings}
            onSaved={handleSettingsSaved}
            onDirtyChange={setSettingsDirty}
            onGoToDashboard={() => setTabIndex(0)}
          />
        </TabPanel>

        <TabPanel px="0" pt="$4">
          <CacheWarmupPanel onRunningChange={setWarmupRunning} />
        </TabPanel>
      </Tabs>
    </VStack>
  )
}

export default IndexWorkspace
