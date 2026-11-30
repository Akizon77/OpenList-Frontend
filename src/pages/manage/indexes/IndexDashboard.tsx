import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  createDisclosure,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Heading,
  HStack,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverHeader,
  PopoverTrigger,
  Progress,
  ProgressIndicator,
  SimpleGrid,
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
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  Show,
} from "solid-js"
import { TiWarning } from "solid-icons/ti"
import { MultiPathInput } from "~/components"
import { useFetch, useT } from "~/hooks"
import { PEmptyResp, PResp } from "~/types"
import {
  buildIndex,
  formatDate,
  handleResp,
  handleRespWithoutNotify,
  handleRespWithNotifySuccess,
  notify,
  r,
  updateIndex,
} from "~/utils"
import { LineMdConfirmCircleTwotone, LineMdLoadingTwotoneLoop } from "./icons"
import {
  engineLabel,
  modeLabel,
  skipReasonLabel,
  statusLabel,
  tx,
} from "./i18n"
import {
  computeProgressPercent,
  formatElapsed,
  formatNumber,
  formatScanRate,
  IndexProgress,
  isIndexRunning,
  resolveIndexStatus,
  statusColorScheme,
  statusIconColor,
  supportsIncrementalUpdate,
} from "./progress"

export interface IndexDashboardProps {
  searchEngine: string
  autoUpdateEnabled: boolean
  maxDepth: number
  refreshVersion: number
  onOpenSettings: () => void
  onStateChange?: (state: { running: boolean; errorCount: number }) => void
}

const POLL_INTERVAL_MS = 1500

const IndexDashboard = (props: IndexDashboardProps) => {
  const t = useT()

  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const activeBg = useColorModeValue("$info2", "$info3")
  const activeBorder = useColorModeValue("$info6", "$info7")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")

  const [progress, setProgress] = createSignal<IndexProgress>()
  const [stopping, setStopping] = createSignal(false)
  const [updatingMount, setUpdatingMount] = createSignal<string | null>(null)
  const [storageFilter, setStorageFilter] = createSignal<"all" | "issues">(
    "all",
  )
  const [showErrors, setShowErrors] = createSignal(false)
  const [errorStorageFilter, setErrorStorageFilter] = createSignal<string>("")
  const [nowMs, setNowMs] = createSignal(Date.now())

  let errorPanelRef: HTMLDivElement | undefined

  const [progressLoading, getProgressReq] = useFetch((): PResp<IndexProgress> =>
    r.get("/admin/index/progress"),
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
    if (shouldPoll && props.searchEngine !== "none") {
      pollTimer = window.setTimeout(() => {
        void refreshProgress(true)
      }, POLL_INTERVAL_MS)
    }
  }
  onCleanup(clearPollTimer)

  const isDisabled = createMemo(() => props.searchEngine === "none")
  const running = createMemo(() => !isDisabled() && isIndexRunning(progress()))
  const status = createMemo(() =>
    progress() ? resolveIndexStatus(progress()!) : "idle",
  )
  const canUpdate = createMemo(() =>
    supportsIncrementalUpdate(progress(), props.searchEngine),
  )
  const storages = createMemo(() => progress()?.storages ?? [])
  const errors = createMemo(() => progress()?.errors ?? [])
  const totalErrorCount = createMemo(
    () => progress()?.error_count ?? errors().length,
  )
  const hasErrors = createMemo(
    () => totalErrorCount() > 0 || Boolean(progress()?.error),
  )

  createEffect(() => {
    props.onStateChange?.({
      running: running(),
      errorCount: isDisabled() ? 0 : totalErrorCount(),
    })
  })

  createEffect(() => {
    if (!running()) {
      setStopping(false)
      return
    }
    setNowMs(Date.now())
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    onCleanup(() => window.clearInterval(timer))
  })

  const refreshProgress = async (silent = false) => {
    if (props.searchEngine === "none") {
      clearPollTimer()
      setProgress(undefined)
      return
    }
    const resp = await getProgressReq()
    const handler = silent ? handleRespWithoutNotify : handleResp
    handler(
      resp,
      (data) => {
        setProgress(data)
        const active = isIndexRunning(data)
        if (!active) {
          setStopping(false)
        }
        schedulePoll(active)
      },
      (_, code) => {
        if (code === 404) {
          setProgress(undefined)
          clearPollTimer()
          return
        }
        if (running()) {
          schedulePoll(true)
        }
      },
    )
  }

  createEffect(
    on(
      () => [props.searchEngine, props.refreshVersion] as const,
      ([engine]) => {
        if (engine === "none") {
          clearPollTimer()
          setProgress(undefined)
          return
        }
        if (engine) {
          void refreshProgress(true)
        }
      },
    ),
  )

  const [rebuildLoading, rebuildReq] = useFetch(buildIndex)
  const handleBuildAll = async () => {
    const resp = await rebuildReq()
    handleRespWithNotifySuccess(resp, () => {
      void refreshProgress(true)
    })
  }

  const [stopLoading, stopReq] = useFetch((): PEmptyResp =>
    r.post("/admin/index/stop"),
  )
  const handleStop = async () => {
    setStopping(true)
    const resp = await stopReq()
    handleRespWithNotifySuccess(
      resp,
      () => {
        void refreshProgress(true)
      },
      () => {
        setStopping(false)
      },
    )
  }

  const [clearLoading, clearReq] = useFetch((): PEmptyResp =>
    r.post("/admin/index/clear"),
  )
  const handleClear = async (closePopover: () => void) => {
    const resp = await clearReq()
    handleRespWithNotifySuccess(resp, () => {
      closePopover()
      setShowErrors(false)
      setErrorStorageFilter("")
      void refreshProgress(true)
    })
  }

  const [updateLoading, updateReq] = useFetch(updateIndex)
  const handleUpdateSingleStorage = async (mountPath: string) => {
    setUpdatingMount(mountPath)
    try {
      const resp = await updateReq([mountPath], props.maxDepth)
      handleRespWithNotifySuccess(resp, () => {
        void refreshProgress(true)
      })
    } finally {
      setUpdatingMount(null)
    }
  }

  const {
    isOpen: updateModalOpen,
    onOpen: openUpdateModal,
    onClose: closeUpdateModal,
  } = createDisclosure()
  const [updatePathsText, setUpdatePathsText] = createSignal("")
  const [updateMaxDepth, setUpdateMaxDepth] = createSignal(20)

  const handleOpenUpdateModal = () => {
    setUpdateMaxDepth(props.maxDepth || 20)
    openUpdateModal()
  }

  const appendQuickPath = (mountPath: string) => {
    const existing = updatePathsText()
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean)
    if (!existing.includes(mountPath)) {
      setUpdatePathsText([...existing, mountPath].join("\n"))
    }
  }

  const handleSubmitUpdatePaths = async () => {
    const paths = updatePathsText()
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean)
    if (paths.length === 0) {
      notify.warning(
        tx("请至少选择或输入一个要更新的路径", "Please add at least one path"),
      )
      return
    }
    const depth = Number.isFinite(updateMaxDepth())
      ? updateMaxDepth()
      : props.maxDepth || 20
    const resp = await updateReq(paths, depth)
    handleRespWithNotifySuccess(resp, () => {
      closeUpdateModal()
      void refreshProgress(true)
    })
  }

  const progressPct = createMemo(() =>
    progress() ? computeProgressPercent(progress()!) : null,
  )
  const elapsedText = createMemo(() =>
    formatElapsed(progress()?.started_at, nowMs()),
  )
  const scanRate = createMemo(() =>
    formatScanRate(progress()?.scanned_count, progress()?.started_at, nowMs()),
  )

  const headline = createMemo(() => {
    if (stopping()) {
      return tx("正在停止索引任务...", "Stopping index task...")
    }
    const s = status()
    const mode = progress()?.mode
    switch (s) {
      case "scanning":
        return mode === "update"
          ? tx("正在增量扫描指定路径...", "Scanning selected paths...")
          : tx("正在全量扫描存储目录...", "Scanning all storages...")
      case "writing":
        return tx("正在写入搜索索引...", "Writing search index...")
      case "done":
        return tx("搜索索引已就绪", "Search index is ready")
      case "partial":
        return tx(
          "索引部分完成（异常目录已保留旧索引）",
          "Partially indexed (previous data preserved on failed folders)",
        )
      case "failed":
        return tx(
          "上次索引构建失败（已保留旧索引）",
          "Last index build failed (previous index preserved)",
        )
      case "stopped":
        return tx("上次索引已手动停止", "Last index run was stopped")
      default:
        return tx("尚未构建搜索索引", "Search index has not been built yet")
    }
  })

  const iconComponent = createMemo(() => {
    if (running()) return LineMdLoadingTwotoneLoop
    if (
      status() === "failed" ||
      status() === "partial" ||
      status() === "stopped"
    ) {
      return TiWarning
    }
    return LineMdConfirmCircleTwotone
  })

  const activeStorageCount = createMemo(
    () => storages().filter((s) => s.status !== "skipped").length,
  )
  const skippedStorageCount = createMemo(
    () => storages().filter((s) => s.status === "skipped").length,
  )
  const issueStorageCount = createMemo(
    () =>
      storages().filter(
        (s) =>
          s.status === "failed" ||
          s.status === "partial" ||
          (s.error_count ?? 0) > 0,
      ).length,
  )
  const displayedStorages = createMemo(() => {
    if (storageFilter() === "issues") {
      return storages().filter(
        (s) =>
          s.status === "failed" ||
          s.status === "partial" ||
          (s.error_count ?? 0) > 0,
      )
    }
    return storages()
  })
  const quickPickStorages = createMemo(() =>
    storages().filter((s) => s.status !== "skipped"),
  )

  const filteredErrors = createMemo(() => {
    const target = errorStorageFilter()
    if (!target) return errors()
    return errors().filter((e) => e.storage === target)
  })

  const inspectErrorsForStorage = (mountPath: string) => {
    setErrorStorageFilter(mountPath)
    setShowErrors(true)
    queueMicrotask(() => {
      errorPanelRef?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    })
  }

  const hasBuiltBefore = createMemo(() =>
    Boolean(progress()?.last_done_time || (progress()?.obj_count ?? 0) > 0),
  )

  const canClear = createMemo(
    () =>
      !running() &&
      Boolean(
        (progress()?.obj_count ?? 0) > 0 ||
        progress()?.last_done_time ||
        progress()?.error,
      ),
  )

  const showLastAttempt = createMemo(() => {
    const attempt = progress()?.last_attempt_time
    if (!attempt) return false
    return attempt !== progress()?.last_done_time
  })

  return (
    <VStack w="$full" spacing="$4" alignItems="stretch">
      <Show
        when={!isDisabled()}
        fallback={
          <Box
            w="$full"
            p="$6"
            rounded="$xl"
            border={`1px solid ${borderColor()}`}
            bg={cardBg()}
          >
            <VStack spacing="$3" alignItems="start" maxW="640px">
              <Badge colorScheme="neutral">
                {tx("本地索引未开启", "Local index disabled")}
              </Badge>
              <Heading size="lg">
                {tx(
                  "当前搜索索引引擎为「不启用」",
                  "Local search indexing is currently disabled",
                )}
              </Heading>
              <Text fontSize="$sm" color="$neutral11">
                {tx(
                  "开启本地索引引擎后，可对所有挂载存储建立搜索索引。如果你只使用支持原生搜索的存储（例如 Emby），无需建立本地索引即可直接在首页使用搜索功能。",
                  "Enable a local search index engine to index files across your mounted storages. Native-search storages (such as Emby) remain searchable without a local index.",
                )}
              </Text>
              <HStack spacing="$2" pt="$1">
                <Button
                  variant="solid"
                  colorScheme="info"
                  onClick={props.onOpenSettings}
                >
                  {tx("前往索引设置开启", "Enable in Index Settings")}
                </Button>
              </HStack>
            </VStack>
          </Box>
        }
      >
        {/* Hero Status & Controls Card */}
        <Box
          w="$full"
          p="$4"
          rounded="$xl"
          border={`1px solid ${running() ? activeBorder() : borderColor()}`}
          bg={cardBg()}
          shadow="$sm"
        >
          <VStack w="$full" spacing="$4" alignItems="stretch">
            <Flex
              w="$full"
              justifyContent="space-between"
              alignItems={{ "@initial": "start", "@md": "center" }}
              direction={{ "@initial": "column", "@md": "row" }}
              gap="$3"
            >
              <HStack spacing="$3" alignItems="center" minW="0">
                <Flex
                  alignItems="center"
                  justifyContent="center"
                  boxSize="$12"
                  rounded="$full"
                  bg={subtleBg()}
                  flexShrink={0}
                >
                  <Icon
                    boxSize="$7"
                    color={statusIconColor(status(), hasErrors())}
                    as={iconComponent()}
                  />
                </Flex>
                <VStack spacing="$1" alignItems="start" minW="0">
                  <Heading size="lg" css={{ wordBreak: "break-word" }}>
                    {headline()}
                  </Heading>
                  <HStack spacing="$2" wrap="wrap">
                    <Badge colorScheme={statusColorScheme(status())}>
                      {statusLabel(status())}
                    </Badge>
                    <Badge colorScheme="neutral">
                      {engineLabel(props.searchEngine)}
                    </Badge>
                    <Show when={progress()?.mode}>
                      <Badge colorScheme="neutral">
                        {modeLabel(progress()?.mode)}
                      </Badge>
                    </Show>
                    <Badge
                      colorScheme={
                        props.autoUpdateEnabled && canUpdate()
                          ? "success"
                          : "neutral"
                      }
                    >
                      {props.autoUpdateEnabled && canUpdate()
                        ? tx("自动更新：开", "Auto-update: On")
                        : tx("自动更新：关", "Auto-update: Off")}
                    </Badge>
                    <Show when={running()}>
                      <Badge colorScheme="info">
                        {tx("实时刷新中", "Live polling")}
                      </Badge>
                    </Show>
                  </HStack>
                </VStack>
              </HStack>

              {/* Single Clear Action Bar */}
              <HStack spacing="$2" wrap="wrap" flexShrink={0}>
                <Show
                  when={!running()}
                  fallback={
                    <Button
                      variant="solid"
                      colorScheme="danger"
                      onClick={handleStop}
                      loading={stopLoading() || stopping()}
                    >
                      {stopping()
                        ? tx("正在停止...", "Stopping...")
                        : tx("停止索引", "Stop")}
                    </Button>
                  }
                >
                  <Button
                    variant="solid"
                    colorScheme="info"
                    onClick={handleBuildAll}
                    loading={rebuildLoading()}
                  >
                    {hasBuiltBefore()
                      ? tx("重建全部索引", "Rebuild all")
                      : tx("开始构建索引", "Build index")}
                  </Button>
                  <Show when={canUpdate()}>
                    <Button
                      colorScheme="info"
                      onClick={handleOpenUpdateModal}
                      disabled={updatingMount() !== null}
                    >
                      {tx("按路径更新", "Update paths")}
                    </Button>
                  </Show>
                  <Popover>
                    {({ onClose }) => (
                      <>
                        <PopoverTrigger
                          as={Button}
                          colorScheme="danger"
                          disabled={!canClear()}
                        >
                          {tx("清空索引", "Clear")}
                        </PopoverTrigger>
                        <PopoverContent maxW="280px">
                          <PopoverArrow />
                          <PopoverHeader fontWeight="$semibold" fontSize="$sm">
                            {tx("确认清空全部索引？", "Clear all indexes?")}
                          </PopoverHeader>
                          <PopoverBody>
                            <VStack spacing="$3" alignItems="start">
                              <Text fontSize="$xs" color="$neutral11">
                                {tx(
                                  "将删除所有已建本地索引记录，清空后需重新构建才能通过本地索引搜索文件。",
                                  "This deletes all local search index entries. You will need to rebuild before searching local indexes again.",
                                )}
                              </Text>
                              <HStack spacing="$2">
                                <Button
                                  size="sm"
                                  colorScheme="neutral"
                                  onClick={onClose}
                                >
                                  {t("global.cancel")}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="solid"
                                  colorScheme="danger"
                                  loading={clearLoading()}
                                  onClick={() => handleClear(onClose)}
                                >
                                  {tx("确认清空", "Clear all")}
                                </Button>
                              </HStack>
                            </VStack>
                          </PopoverBody>
                        </PopoverContent>
                      </>
                    )}
                  </Popover>
                </Show>
                <Button
                  colorScheme="neutral"
                  onClick={() => void refreshProgress(false)}
                  loading={progressLoading()}
                >
                  {tx("刷新", "Refresh")}
                </Button>
              </HStack>
            </Flex>

            {/* Live Activity Panel (only while running) */}
            <Show when={running() && progress()}>
              <Box
                w="$full"
                p="$3"
                rounded="$lg"
                bg={activeBg()}
                border={`1px solid ${activeBorder()}`}
              >
                <VStack w="$full" spacing="$2" alignItems="stretch">
                  <Flex
                    justifyContent="space-between"
                    alignItems="center"
                    wrap="wrap"
                    gap="$2"
                  >
                    <HStack spacing="$2" wrap="wrap">
                      <Spinner size="xs" color="$info10" />
                      <Text fontSize="$sm" fontWeight="$semibold">
                        {status() === "writing"
                          ? tx("阶段：写入索引", "Phase: Writing index")
                          : tx("阶段：扫描目录", "Phase: Scanning folders")}
                      </Text>
                      <Show when={progress()?.current_storage}>
                        <Badge colorScheme="info">
                          {progress()!.current_storage}
                        </Badge>
                      </Show>
                      <Show when={(progress()?.total_storages ?? 0) > 0}>
                        <Text fontSize="$xs" color="$neutral11">
                          {tx(
                            `已完成 ${progress()?.done_storages ?? 0} / ${progress()?.total_storages} 个存储`,
                            `${progress()?.done_storages ?? 0} / ${progress()?.total_storages} storages done`,
                          )}
                        </Text>
                      </Show>
                    </HStack>

                    <HStack spacing="$3" wrap="wrap">
                      <Show when={scanRate() !== null}>
                        <Text fontSize="$xs" color="$neutral11">
                          {tx(
                            `速度：${formatNumber(scanRate())} 项/秒`,
                            `Rate: ${formatNumber(scanRate())}/s`,
                          )}
                        </Text>
                      </Show>
                      <Show when={elapsedText()}>
                        <Text
                          fontSize="$xs"
                          color="$neutral11"
                          css={{ fontFamily: "monospace" }}
                        >
                          {tx(
                            `已耗时 ${elapsedText()}`,
                            `Elapsed ${elapsedText()}`,
                          )}
                        </Text>
                      </Show>
                    </HStack>
                  </Flex>

                  <Progress
                    size="sm"
                    rounded="$full"
                    trackColor="$info4"
                    value={progressPct() ?? 0}
                    indeterminate={progressPct() === null}
                  >
                    <ProgressIndicator color="$info9" striped animated />
                  </Progress>

                  <Flex
                    justifyContent="space-between"
                    alignItems="center"
                    wrap="wrap"
                    gap="$2"
                  >
                    <Text fontSize="$xs" css={{ wordBreak: "break-all" }}>
                      <Show
                        when={
                          status() === "writing" &&
                          (progress()?.write_total ?? 0) > 0
                        }
                        fallback={
                          <>
                            <Text as="span" color="$neutral11">
                              {tx("当前路径：", "Current path: ")}
                            </Text>
                            <Box as="span" css={{ fontFamily: "monospace" }}>
                              {progress()?.current_path ||
                                progress()?.current_storage ||
                                "/"}
                            </Box>
                          </>
                        }
                      >
                        <Text as="span" color="$neutral11">
                          {tx("正在写入：", "Writing: ")}
                        </Text>
                        <Box as="span" css={{ fontFamily: "monospace" }}>
                          {progress()?.current_storage ||
                            progress()?.current_path ||
                            "/"}{" "}
                          ({formatNumber(progress()?.written_count)} /{" "}
                          {formatNumber(progress()?.write_total)})
                        </Box>
                      </Show>
                    </Text>

                    <HStack spacing="$3" wrap="wrap">
                      <Text fontSize="$xs" color="$neutral11">
                        {tx(
                          `本次扫描：${formatNumber(progress()?.scanned_count)} 项`,
                          `Scanned: ${formatNumber(progress()?.scanned_count)}`,
                        )}
                      </Text>
                      <Show when={(progress()?.scanned_dirs ?? 0) > 0}>
                        <Text fontSize="$xs" color="$neutral11">
                          {tx(
                            `${formatNumber(progress()?.scanned_dirs)} 个目录`,
                            `${formatNumber(progress()?.scanned_dirs)} folders`,
                          )}
                        </Text>
                      </Show>
                      <Show when={totalErrorCount() > 0}>
                        <Badge
                          colorScheme="warning"
                          cursor="pointer"
                          onClick={() => inspectErrorsForStorage("")}
                        >
                          {tx(
                            `${totalErrorCount()} 处异常`,
                            `${totalErrorCount()} errors`,
                          )}
                        </Badge>
                      </Show>
                    </HStack>
                  </Flex>
                </VStack>
              </Box>
            </Show>

            {/* Summary KPI Strip */}
            <Show when={progress()}>
              <SimpleGrid
                w="$full"
                columns={{ "@initial": 2, "@md": 4 }}
                gap="$3"
              >
                <Box p="$3" rounded="$lg" bg={subtleBg()}>
                  <Text fontSize="$xs" color="$neutral11">
                    {tx("已索引对象", "Indexed objects")}
                  </Text>
                  <Text fontSize="$xl" fontWeight="$bold" mt="$1">
                    {formatNumber(progress()?.obj_count)}
                  </Text>
                </Box>

                <Box p="$3" rounded="$lg" bg={subtleBg()}>
                  <Text fontSize="$xs" color="$neutral11">
                    {tx("存储索引覆盖", "Indexed storages")}
                  </Text>
                  <HStack spacing="$2" alignItems="baseline" mt="$1">
                    <Text fontSize="$xl" fontWeight="$bold">
                      {progress()?.done_storages ?? 0} /{" "}
                      {progress()?.total_storages ?? activeStorageCount()}
                    </Text>
                    <Show when={(progress()?.failed_storages ?? 0) > 0}>
                      <Badge colorScheme="danger">
                        {tx(
                          `${progress()?.failed_storages} 失败`,
                          `${progress()?.failed_storages} failed`,
                        )}
                      </Badge>
                    </Show>
                  </HStack>
                  <Show when={skippedStorageCount() > 0}>
                    <Text fontSize="$xs" color="$neutral10" mt="$0_5">
                      {tx(
                        `另有 ${skippedStorageCount()} 个已跳过`,
                        `${skippedStorageCount()} skipped`,
                      )}
                    </Text>
                  </Show>
                </Box>

                <Box p="$3" rounded="$lg" bg={subtleBg()}>
                  <Text fontSize="$xs" color="$neutral11">
                    {tx("上次成功时间", "Last successful build")}
                  </Text>
                  <Text fontSize="$sm" fontWeight="$semibold" mt="$1_5">
                    {progress()?.last_done_time
                      ? formatDate(progress()!.last_done_time!)
                      : tx("从未构建", "Never")}
                  </Text>
                  <Show when={showLastAttempt()}>
                    <Text fontSize="$xs" color="$neutral10" mt="$0_5">
                      {tx("上次尝试：", "Last attempt: ")}
                      {formatDate(progress()!.last_attempt_time!)}
                    </Text>
                  </Show>
                </Box>

                <Box
                  p="$3"
                  rounded="$lg"
                  bg={subtleBg()}
                  cursor={errors().length > 0 ? "pointer" : "default"}
                  onClick={() => {
                    if (errors().length > 0) {
                      inspectErrorsForStorage("")
                    }
                  }}
                >
                  <Text fontSize="$xs" color="$neutral11">
                    {tx("最近异常", "Recent errors")}
                  </Text>
                  <HStack spacing="$2" alignItems="center" mt="$1">
                    <Text
                      fontSize="$xl"
                      fontWeight="$bold"
                      color={
                        totalErrorCount() > 0
                          ? status() === "failed"
                            ? "$danger10"
                            : "$warning10"
                          : "$success10"
                      }
                    >
                      {formatNumber(totalErrorCount())}
                    </Text>
                    <Show when={errors().length > 0}>
                      <Text fontSize="$xs" color="$info10">
                        {tx("点击查看", "View")}
                      </Text>
                    </Show>
                  </HStack>
                </Box>
              </SimpleGrid>
            </Show>

            {/* Summary Warning / Error Banner */}
            <Show when={progress()?.error}>
              <Alert
                status={status() === "failed" ? "danger" : "warning"}
                variant="subtle"
              >
                <AlertIcon mr="$2_5" />
                <AlertDescription
                  fontSize="$sm"
                  css={{ wordBreak: "break-word" }}
                >
                  {progress()!.error}
                </AlertDescription>
              </Alert>
            </Show>
          </VStack>
        </Box>

        {/* Per-Storage Breakdown Card */}
        <Box
          w="$full"
          rounded="$xl"
          border={`1px solid ${borderColor()}`}
          bg={cardBg()}
          shadow="$sm"
          overflow="hidden"
        >
          <Flex
            p="$4"
            pb="$3"
            justifyContent="space-between"
            alignItems={{ "@initial": "start", "@sm": "center" }}
            direction={{ "@initial": "column", "@sm": "row" }}
            gap="$2"
          >
            <VStack alignItems="start" spacing="$0_5">
              <HStack spacing="$2">
                <Heading size="sm">
                  {tx("各存储索引状态", "Storage index status")}
                </Heading>
                <Badge colorScheme="neutral">{storages().length}</Badge>
              </HStack>
              <Text fontSize="$xs" color="$neutral11">
                {canUpdate()
                  ? tx(
                      "可对单个存储直接点击「更新」或「重试」；标注「原生搜索」的存储无需建索引也能实时搜索。",
                      "Update or retry any individual storage directly. Native-search storages work in real time without local indexing.",
                    )
                  : tx(
                      "当前引擎仅支持全量重建；标注「原生搜索」的存储无需建索引也能实时搜索。",
                      "Current engine requires full rebuilds. Native-search storages work in real time without local indexing.",
                    )}
              </Text>
            </VStack>

            <Show when={issueStorageCount() > 0}>
              <HStack spacing="$1_5">
                <Button
                  size="xs"
                  variant={storageFilter() === "all" ? "solid" : "subtle"}
                  colorScheme="neutral"
                  onClick={() => setStorageFilter("all")}
                >
                  {tx(
                    `全部 (${storages().length})`,
                    `All (${storages().length})`,
                  )}
                </Button>
                <Button
                  size="xs"
                  variant={storageFilter() === "issues" ? "solid" : "subtle"}
                  colorScheme="warning"
                  onClick={() => setStorageFilter("issues")}
                >
                  {tx(
                    `异常 (${issueStorageCount()})`,
                    `Issues (${issueStorageCount()})`,
                  )}
                </Button>
              </HStack>
            </Show>
          </Flex>

          <Show
            when={displayedStorages().length > 0}
            fallback={
              <Box px="$4" pb="$4">
                <Text fontSize="$sm" color="$neutral10">
                  {tx("当前没有已启用的存储。", "No active storages found.")}
                </Text>
              </Box>
            }
          >
            <Box w="$full" overflowX="auto">
              <Table highlightOnHover dense>
                <Thead>
                  <Tr>
                    <Th>{tx("存储路径", "Storage")}</Th>
                    <Th>{tx("状态", "Status")}</Th>
                    <Th>{tx("对象数", "Objects")}</Th>
                    <Th>{tx("异常", "Errors")}</Th>
                    <Th>{tx("上次更新", "Last updated")}</Th>
                    <Show when={canUpdate()}>
                      <Th>{tx("操作", "Action")}</Th>
                    </Show>
                  </Tr>
                </Thead>
                <Tbody>
                  <For each={displayedStorages()}>
                    {(item) => {
                      const isRowActive = () =>
                        item.status === "scanning" || item.status === "writing"
                      const isRowIssue = () =>
                        item.status === "failed" || item.status === "partial"
                      const driverDisplay = () =>
                        item.driver
                          ? t(
                              `drivers.drivers.${item.driver}`,
                              undefined,
                              item.driver,
                            )
                          : ""
                      const skipTip = () => skipReasonLabel(item.skip_reason)
                      return (
                        <Tr>
                          <Td>
                            <VStack alignItems="start" spacing="$1">
                              <Text
                                fontSize="$sm"
                                fontWeight="$medium"
                                css={{
                                  fontFamily: "monospace",
                                  wordBreak: "break-all",
                                }}
                              >
                                {item.mount_path}
                              </Text>
                              <HStack spacing="$1_5" wrap="wrap">
                                <Show when={driverDisplay()}>
                                  <Badge colorScheme="neutral">
                                    {driverDisplay()}
                                  </Badge>
                                </Show>
                                <Show when={item.native_search}>
                                  <Badge colorScheme="info">
                                    {tx("原生实时搜索", "Native search")}
                                  </Badge>
                                </Show>
                              </HStack>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack alignItems="start" spacing="$1">
                              <HStack spacing="$1_5">
                                <Show when={isRowActive()}>
                                  <Spinner size="xs" color="$info9" />
                                </Show>
                                <Badge
                                  colorScheme={statusColorScheme(item.status)}
                                >
                                  {statusLabel(item.status)}
                                </Badge>
                              </HStack>
                              <Show
                                when={item.status === "skipped" && skipTip()}
                              >
                                <Text fontSize="$xs" color="$neutral10">
                                  {skipTip()}
                                </Text>
                              </Show>
                            </VStack>
                          </Td>
                          <Td css={{ whiteSpace: "nowrap" }}>
                            <VStack alignItems="start" spacing="$0_5">
                              <Text fontSize="$sm">
                                {item.status === "skipped"
                                  ? "-"
                                  : formatNumber(item.obj_count)}
                              </Text>
                              <Show
                                when={
                                  isRowActive() &&
                                  ((item.scanned_count ?? 0) > 0 ||
                                    (item.scanned_dirs ?? 0) > 0)
                                }
                              >
                                <Text fontSize="$xs" color="$info10">
                                  {tx(
                                    `已扫 ${formatNumber(item.scanned_count)} 项`,
                                    `+${formatNumber(item.scanned_count)}`,
                                  )}
                                  <Show when={(item.scanned_dirs ?? 0) > 0}>
                                    {tx(
                                      ` / ${formatNumber(item.scanned_dirs)} 目录`,
                                      ` · ${formatNumber(item.scanned_dirs)} dirs`,
                                    )}
                                  </Show>
                                </Text>
                              </Show>
                            </VStack>
                          </Td>
                          <Td maxW="280px" css={{ wordBreak: "break-word" }}>
                            <Show
                              when={(item.error_count ?? 0) > 0 || item.error}
                              fallback={
                                <Text fontSize="$xs" color="$neutral10">
                                  -
                                </Text>
                              }
                            >
                              <VStack alignItems="start" spacing="$1">
                                <Show when={(item.error_count ?? 0) > 0}>
                                  <Badge
                                    colorScheme={
                                      item.status === "failed"
                                        ? "danger"
                                        : "warning"
                                    }
                                    cursor="pointer"
                                    onClick={() =>
                                      inspectErrorsForStorage(item.mount_path)
                                    }
                                  >
                                    {tx(
                                      `${item.error_count} 处异常`,
                                      `${item.error_count} errors`,
                                    )}
                                  </Badge>
                                </Show>
                                <Show when={item.error}>
                                  <Text fontSize="$xs" color="$neutral11">
                                    {item.error}
                                  </Text>
                                </Show>
                              </VStack>
                            </Show>
                          </Td>
                          <Td
                            fontSize="$xs"
                            color="$neutral11"
                            css={{ whiteSpace: "nowrap" }}
                          >
                            {item.updated_at
                              ? formatDate(item.updated_at)
                              : item.last_attempt
                                ? formatDate(item.last_attempt)
                                : "-"}
                          </Td>
                          <Show when={canUpdate()}>
                            <Td css={{ whiteSpace: "nowrap" }}>
                              <Show
                                when={item.status !== "skipped"}
                                fallback={
                                  <Text fontSize="$xs" color="$neutral10">
                                    -
                                  </Text>
                                }
                              >
                                <Button
                                  size="xs"
                                  colorScheme={
                                    isRowIssue() ? "warning" : "info"
                                  }
                                  loading={updatingMount() === item.mount_path}
                                  disabled={
                                    running() || updatingMount() !== null
                                  }
                                  onClick={() =>
                                    void handleUpdateSingleStorage(
                                      item.mount_path,
                                    )
                                  }
                                >
                                  {isRowIssue()
                                    ? tx("重试", "Retry")
                                    : tx("更新", "Update")}
                                </Button>
                              </Show>
                            </Td>
                          </Show>
                        </Tr>
                      )
                    }}
                  </For>
                </Tbody>
              </Table>
            </Box>
          </Show>
        </Box>

        {/* Collapsible Error Details Card */}
        <Show when={errors().length > 0}>
          <Box
            ref={errorPanelRef}
            w="$full"
            rounded="$xl"
            border={`1px solid ${borderColor()}`}
            bg={cardBg()}
            shadow="$sm"
            overflow="hidden"
          >
            <Flex
              p="$4"
              justifyContent="space-between"
              alignItems="center"
              wrap="wrap"
              gap="$2"
            >
              <HStack spacing="$2" wrap="wrap">
                <Heading size="sm">
                  {tx("异常目录明细", "Error details")}
                </Heading>
                <Badge
                  colorScheme={status() === "failed" ? "danger" : "warning"}
                >
                  {totalErrorCount()}
                </Badge>
                <Show when={errorStorageFilter()}>
                  <Badge colorScheme="info">{errorStorageFilter()}</Badge>
                  <Button
                    size="xs"
                    variant="ghost"
                    colorScheme="neutral"
                    onClick={() => setErrorStorageFilter("")}
                  >
                    {tx("查看全部", "Show all")}
                  </Button>
                </Show>
              </HStack>
              <Button
                size="xs"
                colorScheme="neutral"
                onClick={() => setShowErrors((prev) => !prev)}
              >
                {showErrors()
                  ? tx("收起明细", "Hide details")
                  : tx("展开明细", "Show details")}
              </Button>
            </Flex>

            <Show when={showErrors()}>
              <Box
                w="$full"
                maxH="340px"
                overflowY="auto"
                overflowX="auto"
                borderTop={`1px solid ${borderColor()}`}
              >
                <Table dense>
                  <Thead>
                    <Tr>
                      <Th>{tx("时间", "Time")}</Th>
                      <Th>{tx("存储", "Storage")}</Th>
                      <Th>{tx("路径", "Path")}</Th>
                      <Th>{tx("错误信息", "Error")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    <For each={filteredErrors()}>
                      {(item) => (
                        <Tr>
                          <Td fontSize="$xs" css={{ whiteSpace: "nowrap" }}>
                            {formatDate(item.time)}
                          </Td>
                          <Td fontSize="$xs" css={{ fontFamily: "monospace" }}>
                            {item.storage || "-"}
                          </Td>
                          <Td
                            fontSize="$xs"
                            css={{
                              fontFamily: "monospace",
                              wordBreak: "break-all",
                            }}
                          >
                            {item.path}
                          </Td>
                          <Td fontSize="$xs" css={{ wordBreak: "break-word" }}>
                            {item.error}
                          </Td>
                        </Tr>
                      )}
                    </For>
                  </Tbody>
                </Table>
                <Show
                  when={
                    !errorStorageFilter() && totalErrorCount() > errors().length
                  }
                >
                  <Text fontSize="$xs" color="$neutral10" px="$4" py="$2">
                    {tx(
                      `仅展示前 ${errors().length} 条，共 ${totalErrorCount()} 处异常。`,
                      `Showing first ${errors().length} of ${totalErrorCount()} errors.`,
                    )}
                  </Text>
                </Show>
              </Box>
            </Show>
          </Box>
        </Show>
      </Show>

      {/* Update Specific Paths Modal */}
      <Modal size="lg" opened={updateModalOpen()} onClose={closeUpdateModal}>
        <ModalOverlay />
        <ModalContent>
          <ModalCloseButton />
          <ModalHeader>
            {tx("按路径增量更新索引", "Update index for specific paths")}
          </ModalHeader>
          <ModalBody>
            <VStack spacing="$4" alignItems="stretch">
              <Text fontSize="$sm" color="$neutral11">
                {tx(
                  "仅重新扫描并同步所选路径下的索引，其他目录的已有索引保持不变。",
                  "Rescans and syncs only the selected paths while keeping all other indexed paths untouched.",
                )}
              </Text>

              <Show when={quickPickStorages().length > 0}>
                <VStack spacing="$1_5" alignItems="start">
                  <Text fontSize="$xs" color="$neutral11">
                    {tx("快速添加存储：", "Quick-add storage:")}
                  </Text>
                  <HStack spacing="$1_5" wrap="wrap">
                    <For each={quickPickStorages()}>
                      {(s) => (
                        <Button
                          size="xs"
                          colorScheme="neutral"
                          onClick={() => appendQuickPath(s.mount_path)}
                        >
                          + {s.mount_path}
                        </Button>
                      )}
                    </For>
                  </HStack>
                </VStack>
              </Show>

              <FormControl>
                <FormLabel>
                  {tx("要更新的路径（每行一个）", "Paths to update")}
                </FormLabel>
                <MultiPathInput
                  value={updatePathsText()}
                  onChange={setUpdatePathsText}
                  valid={true}
                  placeholder={tx(
                    "每行输入一个路径，例如 /movies，或点击右侧图标选择目录",
                    "One path per line, e.g. /movies, or pick folders on the right",
                  )}
                />
              </FormControl>

              <FormControl>
                <FormLabel>{tx("最大扫描深度", "Max scan depth")}</FormLabel>
                <Input
                  type="number"
                  value={updateMaxDepth()}
                  onInput={(e) =>
                    setUpdateMaxDepth(parseInt(e.currentTarget.value, 10))
                  }
                />
                <FormHelperText>
                  {tx(
                    "默认读取当前索引设置的最大深度；填 -1 表示不限制递归层数。",
                    "Defaults to your configured max index depth; use -1 for unlimited depth.",
                  )}
                </FormHelperText>
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap="$2">
            <Button colorScheme="neutral" onClick={closeUpdateModal}>
              {t("global.cancel")}
            </Button>
            <Button
              variant="solid"
              colorScheme="info"
              loading={updateLoading()}
              onClick={handleSubmitUpdatePaths}
            >
              {tx("开始增量更新", "Start update")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  )
}

export default IndexDashboard
