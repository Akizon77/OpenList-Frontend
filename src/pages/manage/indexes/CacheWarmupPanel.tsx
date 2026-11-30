import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Heading,
  HStack,
  Input,
  Spinner,
  Text,
  useColorModeValue,
  VStack,
} from "@hope-ui/solid"
import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  Show,
} from "solid-js"
import { FolderChooseInput } from "~/components"
import { useFetch } from "~/hooks"
import { PEmptyResp, PResp } from "~/types"
import {
  handleResp,
  handleRespWithoutNotify,
  handleRespWithNotifySuccess,
  r,
} from "~/utils"
import { tx } from "./i18n"
import { formatNumber, ManualScanProgress } from "./progress"

export interface CacheWarmupPanelProps {
  onRunningChange?: (running: boolean) => void
}

const POLL_INTERVAL_MS = 2000

const CacheWarmupPanel = (props: CacheWarmupPanelProps) => {
  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const [progress, setProgress] = createSignal<ManualScanProgress>()
  const [scanPath, setScanPath] = createSignal("/")
  const [rateLimit, setRateLimit] = createSignal(0)

  const [progressLoading, getProgressReq] = useFetch(
    (): PResp<ManualScanProgress> => r.get("/admin/scan/progress"),
  )

  let pollTimer: number | undefined
  const clearPollTimer = () => {
    if (pollTimer !== undefined) {
      window.clearTimeout(pollTimer)
      pollTimer = undefined
    }
  }
  const schedulePoll = (shouldPoll: boolean) => {
    clearPollTimer()
    if (shouldPoll) {
      pollTimer = window.setTimeout(() => {
        void refreshProgress(true)
      }, POLL_INTERVAL_MS)
    }
  }
  onCleanup(clearPollTimer)

  const running = createMemo(() => Boolean(progress() && !progress()!.is_done))

  createEffect(() => {
    props.onRunningChange?.(running())
  })

  const refreshProgress = async (silent = false) => {
    const resp = await getProgressReq()
    const handler = silent ? handleRespWithoutNotify : handleResp
    handler(
      resp,
      (data) => {
        setProgress(data)
        schedulePoll(!data.is_done)
      },
      () => {
        clearPollTimer()
      },
    )
  }

  void refreshProgress(true)

  const [startLoading, startReq] = useFetch((): PEmptyResp =>
    r.post("/admin/scan/start", {
      path: scanPath().trim() || "/",
      limit: Number.isFinite(rateLimit()) && rateLimit() > 0 ? rateLimit() : 0,
    }),
  )
  const handleStart = async () => {
    const resp = await startReq()
    handleRespWithNotifySuccess(resp, () => {
      void refreshProgress(true)
    })
  }

  const [stopLoading, stopReq] = useFetch((): PEmptyResp =>
    r.post("/admin/scan/stop"),
  )
  const handleStop = async () => {
    const resp = await stopReq()
    handleRespWithNotifySuccess(resp, () => {
      void refreshProgress(true)
    })
  }

  return (
    <VStack w="$full" spacing="$4" alignItems="stretch">
      <Alert status="info" variant="subtle">
        <AlertIcon mr="$2_5" />
        <Box>
          <AlertTitle fontSize="$sm">
            {tx("这不是搜索索引功能", "This is NOT search index building")}
          </AlertTitle>
          <AlertDescription fontSize="$xs" mt="$0_5">
            {tx(
              "「目录预热扫描」会强制递归刷新所选路径的目录列表缓存，并触发目录更新钩子（例如本地 STRM 文件同步；若已开启“自动更新索引”，已建过索引的目录也会顺带刷新）。要建立或重建搜索索引，请使用第一个标签页「搜索索引」。",
              "Cache warm-up recursively refreshes directory listings and triggers update hooks (such as local STRM sync or auto-update hooks). To build or rebuild search indexes, use the Search Index tab.",
            )}
          </AlertDescription>
        </Box>
      </Alert>

      <Box
        w="$full"
        p="$4"
        rounded="$xl"
        border={`1px solid ${borderColor()}`}
        bg={cardBg()}
        shadow="$sm"
      >
        <VStack w="$full" spacing="$4" alignItems="stretch">
          <Flex
            justifyContent="space-between"
            alignItems="center"
            wrap="wrap"
            gap="$2"
          >
            <VStack alignItems="start" spacing="$0_5">
              <Heading size="sm">
                {tx("目录缓存预热与钩子扫描", "Directory cache warm-up scan")}
              </Heading>
              <Text fontSize="$xs" color="$neutral11">
                {tx(
                  "强制拉取远程目录列表并写入目录缓存",
                  "Recursively refreshes remote folder listings into cache",
                )}
              </Text>
            </VStack>
            <HStack spacing="$2">
              <Show when={running()}>
                <Spinner size="xs" color="$info9" />
              </Show>
              <Badge colorScheme={running() ? "info" : "neutral"}>
                {running() ? tx("扫描中", "Running") : tx("空闲", "Idle")}
              </Badge>
            </HStack>
          </Flex>

          {/* Status Strip */}
          <Show when={progress()}>
            <Box p="$3" rounded="$lg" bg={subtleBg()}>
              <VStack alignItems="start" spacing="$1_5">
                <HStack spacing="$4" wrap="wrap">
                  <Text fontSize="$sm">
                    {tx("本次已遍历对象：", "Traversed objects: ")}
                    <Text as="span" fontWeight="$bold">
                      {formatNumber(progress()?.obj_count)}
                    </Text>
                  </Text>
                  <Show when={progress()?.target_path}>
                    <Text fontSize="$xs" color="$neutral11">
                      {tx("目标路径：", "Target: ")}
                      <Box as="span" css={{ fontFamily: "monospace" }}>
                        {progress()!.target_path}
                      </Box>
                    </Text>
                  </Show>
                </HStack>
                <Show when={running() && progress()?.current_path}>
                  <Text fontSize="$xs" css={{ wordBreak: "break-all" }}>
                    <Text as="span" color="$neutral11">
                      {tx("当前扫描：", "Scanning: ")}
                    </Text>
                    <Box as="span" css={{ fontFamily: "monospace" }}>
                      {progress()!.current_path}
                    </Box>
                  </Text>
                </Show>
              </VStack>
            </Box>
          </Show>

          {/* Parameters */}
          <FormControl>
            <FormLabel fontWeight="$medium">
              {tx("要预热的路径", "Path to scan")}
            </FormLabel>
            <FolderChooseInput
              value={scanPath()}
              onChange={(path) => setScanPath(path)}
            />
          </FormControl>

          <FormControl>
            <FormLabel fontWeight="$medium">
              {tx("请求速率限制（次/秒）", "Rate limit (req/s)")}
            </FormLabel>
            <Input
              type="number"
              value={rateLimit()}
              step={0.1}
              min={0}
              onInput={(e) => setRateLimit(parseFloat(e.currentTarget.value))}
            />
            <FormHelperText>
              {tx(
                "0 表示不限速；为避免网盘接口限流，可设为 0.5 ~ 2。",
                "0 means unlimited. Use 0.5-2 to avoid cloud drive rate limits.",
              )}
            </FormHelperText>
          </FormControl>

          {/* Actions */}
          <HStack spacing="$2" wrap="wrap">
            <Show
              when={!running()}
              fallback={
                <Button
                  variant="solid"
                  colorScheme="danger"
                  onClick={handleStop}
                  loading={stopLoading()}
                >
                  {tx("停止扫描", "Stop scan")}
                </Button>
              }
            >
              <Button
                variant="solid"
                colorScheme="info"
                onClick={handleStart}
                loading={startLoading()}
              >
                {tx("开始预热扫描", "Start warm-up scan")}
              </Button>
            </Show>
            <Button
              colorScheme="neutral"
              onClick={() => void refreshProgress(false)}
              loading={progressLoading()}
            >
              {tx("刷新状态", "Refresh")}
            </Button>
          </HStack>
        </VStack>
      </Box>
    </VStack>
  )
}

export default CacheWarmupPanel
