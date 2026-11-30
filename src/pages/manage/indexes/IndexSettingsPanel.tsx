import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  Heading,
  HStack,
  Input,
  Select,
  SelectContent,
  SelectIcon,
  SelectListbox,
  SelectOption,
  SelectOptionIndicator,
  SelectOptionText,
  SelectPlaceholder,
  SelectTrigger,
  SelectValue,
  SimpleGrid,
  Switch as HopeSwitch,
  Text,
  useColorModeValue,
  VStack,
} from "@hope-ui/solid"
import { createMemo, createSignal, For, Show } from "solid-js"
import { MultiPathInput } from "~/components"
import { useFetch, useT } from "~/hooks"
import { setSettings as renewSettings } from "~/store"
import { Group, PEmptyResp, PResp, Resp, SettingItem } from "~/types"
import { handleResp, handleRespWithoutAuthAndNotify, notify, r } from "~/utils"
import { Item } from "../settings/SettingItem"
import { ENGINE_OPTIONS, engineDesc, engineLabel, tx } from "./i18n"

const KNOWN_KEYS = new Set([
  "search_index",
  "auto_update_index",
  "ignore_paths",
  "max_index_depth",
  "index_request_rate_limit",
])

export interface IndexSettingsPanelProps {
  settings: SettingItem[]
  loading: boolean
  onReload: () => Promise<void>
  onSaved: (items: SettingItem[]) => void
  onDirtyChange?: (dirty: boolean) => void
  onGoToDashboard?: () => void
}

const IndexSettingsPanel = (props: IndexSettingsPanelProps) => {
  const t = useT()
  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const [draftOverrides, setDraftOverrides] = createSignal<
    Record<string, string>
  >({})

  const effectiveItems = createMemo(() => {
    const overrides = draftOverrides()
    return props.settings.map((item) =>
      item.key in overrides ? { ...item, value: overrides[item.key] } : item,
    )
  })

  const isDirty = createMemo(() => {
    const overrides = draftOverrides()
    return props.settings.some(
      (item) => item.key in overrides && overrides[item.key] !== item.value,
    )
  })

  const notifyDirty = () => {
    props.onDirtyChange?.(isDirty())
  }

  const getVal = (key: string, fallback = "") => {
    return effectiveItems().find((i) => i.key === key)?.value ?? fallback
  }

  const setVal = (key: string, value: string) => {
    setDraftOverrides((prev) => ({ ...prev, [key]: value }))
    notifyDirty()
  }

  const selectedEngine = createMemo(() => getVal("search_index", "none"))
  const engineOptions = createMemo(() => {
    const raw =
      props.settings
        .find((i) => i.key === "search_index")
        ?.options?.split(",")
        .filter(Boolean) ?? ENGINE_OPTIONS.map((e) => e.value)
    return raw
  })

  const extraItems = createMemo(() =>
    effectiveItems().filter((item) => !KNOWN_KEYS.has(item.key)),
  )

  const [saveLoading, saveReq] = useFetch((items: SettingItem[]): PEmptyResp =>
    r.post("/admin/setting/save", items),
  )
  const [defaultLoading, defaultReq] = useFetch((): PResp<SettingItem[]> =>
    r.post(`/admin/setting/default?group=${Group.INDEX}`),
  )

  const handleSave = async () => {
    const itemsToSave = effectiveItems()
    const prevEngine =
      props.settings.find((i) => i.key === "search_index")?.value ?? "none"
    const nextEngine =
      itemsToSave.find((i) => i.key === "search_index")?.value ?? "none"

    const resp = await saveReq(itemsToSave)
    handleResp(resp, async () => {
      notify.success(t("global.save_success"))
      setDraftOverrides({})
      props.onDirtyChange?.(false)
      handleRespWithoutAuthAndNotify(
        (await r.get("/public/settings")) as Resp<Record<string, string>>,
        renewSettings,
      )
      props.onSaved(itemsToSave)
      if (prevEngine === "none" && nextEngine !== "none") {
        props.onGoToDashboard?.()
      }
    })
  }

  const handleLoadDefaults = async () => {
    const resp = await defaultReq()
    handleResp(resp, (data) => {
      const next: Record<string, string> = {}
      for (const item of data) {
        next[item.key] = item.value
      }
      setDraftOverrides(next)
      notifyDirty()
      notify.info(
        tx(
          "已载入默认设置，点击「保存设置」后生效",
          "Defaults loaded — click Save to apply",
        ),
      )
    })
  }

  const handleReset = async () => {
    setDraftOverrides({})
    props.onDirtyChange?.(false)
    await props.onReload()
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
        <VStack w="$full" spacing="$4" alignItems="stretch">
          <HStack justifyContent="space-between" wrap="wrap" gap="$2">
            <VStack alignItems="start" spacing="$0_5">
              <Heading size="sm">
                {tx("本地搜索索引配置", "Search index configuration")}
              </Heading>
              <Text fontSize="$xs" color="$neutral11">
                {tx(
                  "修改后请点击下方「保存设置」生效。首次开启或切换索引引擎后，需要返回「搜索索引」页构建索引。",
                  "Click Save to apply changes. After enabling or switching engines, build the index from the Search Index tab.",
                )}
              </Text>
            </VStack>
            <Show when={isDirty()}>
              <Badge colorScheme="warning">
                {tx("有未保存的更改", "Unsaved changes")}
              </Badge>
            </Show>
          </HStack>

          {/* Search Engine Selection */}
          <FormControl>
            <FormLabel fontWeight="$medium">
              {tx("索引引擎", "Search index engine")}
            </FormLabel>
            <Select
              value={selectedEngine()}
              onChange={(val) => setVal("search_index", val)}
            >
              <SelectTrigger>
                <SelectPlaceholder>{t("global.choose")}</SelectPlaceholder>
                <SelectValue />
                <SelectIcon />
              </SelectTrigger>
              <SelectContent>
                <SelectListbox>
                  <For each={engineOptions()}>
                    {(opt) => (
                      <SelectOption value={opt}>
                        <SelectOptionText>{engineLabel(opt)}</SelectOptionText>
                        <SelectOptionIndicator />
                      </SelectOption>
                    )}
                  </For>
                </SelectListbox>
              </SelectContent>
            </Select>
            <Show when={engineDesc(selectedEngine())}>
              <Box
                mt="$2"
                px="$3"
                py="$2"
                rounded="$md"
                bg={subtleBg()}
                fontSize="$xs"
                color="$neutral11"
              >
                {engineDesc(selectedEngine())}
              </Box>
            </Show>
          </FormControl>

          {/* Auto Update Toggle */}
          <FormControl
            p="$3"
            rounded="$lg"
            bg={subtleBg()}
            display="flex"
            flexDirection="column"
            gap="$1"
          >
            <HStack justifyContent="space-between" alignItems="center">
              <VStack alignItems="start" spacing="$0_5" flex="1" pr="$3">
                <FormLabel mb="0" fontWeight="$medium">
                  {tx("浏览目录时自动更新索引", "Auto-update index on browse")}
                </FormLabel>
                <Text fontSize="$xs" color="$neutral11">
                  {selectedEngine() === "bleve"
                    ? tx(
                        "Bleve 引擎不支持增量更新，开启此项不会生效。",
                        "Bleve does not support incremental auto-updates.",
                      )
                    : tx(
                        "开启后，每次刷新或修改目录列表时自动同步该目录的搜索索引（仅在已完成初始构建后生效）。",
                        "Automatically syncs a folder's index entries whenever it is refreshed or modified (requires an initial build).",
                      )}
                </Text>
              </VStack>
              <HopeSwitch
                checked={getVal("auto_update_index") === "true"}
                disabled={
                  selectedEngine() === "none" || selectedEngine() === "bleve"
                }
                onChange={(e: { currentTarget: HTMLInputElement }) =>
                  setVal(
                    "auto_update_index",
                    e.currentTarget?.checked ? "true" : "false",
                  )
                }
              />
            </HStack>
          </FormControl>

          {/* Depth + Rate Limit */}
          <SimpleGrid columns={{ "@initial": 1, "@md": 2 }} gap="$4">
            <FormControl>
              <FormLabel fontWeight="$medium">
                {tx("最大索引深度", "Max index depth")}
              </FormLabel>
              <Input
                type="number"
                value={getVal("max_index_depth", "20")}
                onInput={(e) =>
                  setVal("max_index_depth", e.currentTarget.value)
                }
              />
              <FormHelperText>
                {tx(
                  "全量构建时最多向下递归的目录层数，默认 20；设为 -1 表示不限制。",
                  "Maximum directory recursion depth during builds (default 20, -1 for unlimited).",
                )}
              </FormHelperText>
            </FormControl>

            <FormControl>
              <FormLabel fontWeight="$medium">
                {tx(
                  "索引请求限流（次/秒）",
                  "Index request rate limit (req/s)",
                )}
              </FormLabel>
              <Input
                type="number"
                step="0.5"
                value={getVal("index_request_rate_limit", "0")}
                onInput={(e) =>
                  setVal("index_request_rate_limit", e.currentTarget.value)
                }
              />
              <FormHelperText>
                {tx(
                  "单次索引任务每秒向存储发起的最大 API 请求数，0 表示不限速；容易触发风控的网盘建议设为 1~5。",
                  "Max storage API requests per second shared by an index task (0 = unlimited; use 1-5 for strict rate-limited cloud drives).",
                )}
              </FormHelperText>
            </FormControl>
          </SimpleGrid>

          {/* Ignore Paths with Folder Picker */}
          <FormControl>
            <FormLabel fontWeight="$medium">
              {tx("忽略路径", "Ignore paths")}
            </FormLabel>
            <MultiPathInput
              value={getVal("ignore_paths", "")}
              onChange={(val) => setVal("ignore_paths", val)}
              valid={true}
              placeholder={tx(
                "每行一个路径，例如 /temp，也可点击右侧按钮选择目录",
                "One path per line, e.g. /temp, or pick folders on the right",
              )}
            />
            <FormHelperText>
              {tx(
                "构建和自动更新索引时将跳过这些路径及其子目录。单个存储也可在「存储管理」中单独勾选禁用索引。",
                "These paths and their subfolders are skipped during indexing. Individual storages can also disable indexing in Storage settings.",
              )}
            </FormHelperText>
          </FormControl>

          {/* Any future upstream settings in Group.INDEX */}
          <Show when={extraItems().length > 0}>
            <VStack w="$full" spacing="$3" alignItems="stretch">
              <For each={extraItems()}>
                {(item) => (
                  <Item {...item} onChange={(val) => setVal(item.key, val)} />
                )}
              </For>
            </VStack>
          </Show>

          <Show when={selectedEngine() === "bleve"}>
            <Alert status="info" variant="subtle">
              <AlertIcon mr="$2_5" />
              <AlertDescription fontSize="$xs">
                {tx(
                  "提示：更推荐使用「数据库全文索引」，支持单存储更新、自动更新以及异常目录隔离保护。",
                  "Tip: Database full-text index is recommended for single-storage updates, auto-update, and per-folder failure isolation.",
                )}
              </AlertDescription>
            </Alert>
          </Show>

          {/* Actions */}
          <HStack spacing="$2" wrap="wrap" pt="$1">
            <Button
              variant="solid"
              colorScheme="info"
              loading={saveLoading()}
              onClick={handleSave}
            >
              {tx("保存设置", "Save settings")}
            </Button>
            <Button
              colorScheme="warning"
              loading={defaultLoading()}
              disabled={props.loading || saveLoading()}
              onClick={handleLoadDefaults}
            >
              {tx("载入默认值", "Load defaults")}
            </Button>
            <Button
              colorScheme="neutral"
              loading={props.loading}
              disabled={saveLoading() || defaultLoading()}
              onClick={handleReset}
            >
              {tx("重新加载", "Reload")}
            </Button>
          </HStack>
        </VStack>
      </Box>
    </VStack>
  )
}

export default IndexSettingsPanel
