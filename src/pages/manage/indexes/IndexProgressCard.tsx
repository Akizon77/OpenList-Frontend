import {
  Badge,
  Box,
  Button,
  HStack,
  Icon,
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
import { createMemo, createSignal, For, Show } from "solid-js"
import { TiWarning } from "solid-icons/ti"
import { useT } from "~/hooks"
import { formatDate } from "~/utils"
import { LineMdConfirmCircleTwotone, LineMdLoadingTwotoneLoop } from "./icons"
import {
  IndexProgress,
  IndexStatus,
  isIndexRunning,
  resolveIndexStatus,
  statusColorScheme,
  statusIconColor,
} from "./progress"

const IndexProgressCard = (props: { progress: IndexProgress }) => {
  const t = useT()
  const [showErrors, setShowErrors] = createSignal(false)

  const cardBg = useColorModeValue("", "$neutral3")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")
  const warnBg = useColorModeValue("$warning2", "$warning3")
  const dangerBg = useColorModeValue("$danger2", "$danger3")

  const status = createMemo(() => resolveIndexStatus(props.progress))
  const running = createMemo(() => isIndexRunning(props.progress))
  const hasErrors = createMemo(
    () =>
      (props.progress.error_count ?? 0) > 0 || Boolean(props.progress.error),
  )

  const statusLabel = (s: IndexStatus) =>
    t(`indexes.statuses.${s}`, undefined, s)

  const modeLabel = (mode?: string) => {
    if (!mode) return ""
    return t(`indexes.modes.${mode}`, undefined, mode)
  }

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

  const showLastAttempt = createMemo(() => {
    const attempt = props.progress.last_attempt_time
    if (!attempt) return false
    return (
      attempt !== props.progress.last_done_time || Boolean(props.progress.error)
    )
  })

  const storages = createMemo(() => props.progress.storages ?? [])
  const errors = createMemo(() => props.progress.errors ?? [])
  const totalErrorCount = createMemo(
    () => props.progress.error_count ?? errors().length,
  )

  return (
    <VStack w="$full" spacing="$3" alignItems="start">
      <HStack
        spacing="$3"
        w="$full"
        p="$3"
        shadow="$md"
        rounded="$lg"
        bg={cardBg()}
        alignItems="start"
        wrap={{ "@initial": "wrap", "@sm": "nowrap" }}
      >
        <Icon
          boxSize="$20"
          flexShrink={0}
          color={statusIconColor(status(), hasErrors())}
          p="$1"
          as={iconComponent()}
        />
        <VStack spacing="$2" flex="1" minW="0" alignItems="start">
          <HStack spacing="$2" wrap="wrap">
            <Badge colorScheme={statusColorScheme(status())}>
              {statusLabel(status())}
            </Badge>
            <Show when={props.progress.mode}>
              <Badge colorScheme="neutral">
                {modeLabel(props.progress.mode)}
              </Badge>
            </Show>
            <Show when={(props.progress.total_storages ?? 0) > 0}>
              <Badge colorScheme="info">
                {t("indexes.storage_progress")}:{" "}
                {props.progress.done_storages ?? 0}/
                {props.progress.total_storages}
              </Badge>
            </Show>
            <Show when={(props.progress.failed_storages ?? 0) > 0}>
              <Badge colorScheme="danger">
                {t("indexes.failed_storages")}: {props.progress.failed_storages}
              </Badge>
            </Show>
          </HStack>

          <HStack spacing="$4" wrap="wrap">
            <Text>
              {t("indexes.obj_count")}:
              <Badge colorScheme="info" ml="$2">
                {props.progress.obj_count}
              </Badge>
            </Text>
            <Show
              when={
                props.progress.scanned_count !== undefined &&
                (running() || props.progress.scanned_count > 0)
              }
            >
              <Text>
                {t("indexes.scanned_count")}:
                <Badge colorScheme="info" ml="$2">
                  {props.progress.scanned_count}
                </Badge>
              </Text>
            </Show>
            <Show when={totalErrorCount() > 0}>
              <Text>
                {t("indexes.error_count")}:
                <Badge
                  colorScheme={status() === "failed" ? "danger" : "warning"}
                  ml="$2"
                >
                  {totalErrorCount()}
                </Badge>
              </Text>
            </Show>
          </HStack>

          <Show
            when={
              running() &&
              (props.progress.current_storage || props.progress.current_path)
            }
          >
            <Text fontSize="$sm" css={{ wordBreak: "break-all" }}>
              {t("indexes.current_path")}:{" "}
              <Box
                as="span"
                color="$neutral11"
                css={{ fontFamily: "monospace" }}
              >
                {props.progress.current_path || props.progress.current_storage}
              </Box>
            </Text>
          </Show>

          <HStack spacing="$4" wrap="wrap">
            <Text>
              {t("indexes.last_done_time")}:
              <Badge colorScheme="accent" ml="$2">
                {props.progress.last_done_time
                  ? formatDate(props.progress.last_done_time)
                  : t("indexes.unknown")}
              </Badge>
            </Text>
            <Show when={showLastAttempt()}>
              <Text>
                {t("indexes.last_attempt_time")}:
                <Badge colorScheme="neutral" ml="$2">
                  {formatDate(props.progress.last_attempt_time!)}
                </Badge>
              </Text>
            </Show>
            <Show when={running() && props.progress.updated_at}>
              <Text>
                {t("indexes.updated_at")}:
                <Badge colorScheme="neutral" ml="$2">
                  {formatDate(props.progress.updated_at!)}
                </Badge>
              </Text>
            </Show>
          </HStack>

          <Show when={props.progress.error}>
            <Box
              w="$full"
              px="$3"
              py="$2"
              rounded="$md"
              bg={status() === "failed" ? dangerBg() : warnBg()}
              color={status() === "failed" ? "$danger11" : "$warning11"}
              fontSize="$sm"
              css={{ wordBreak: "break-word" }}
            >
              {props.progress.error}
            </Box>
          </Show>
        </VStack>
      </HStack>

      <Show when={storages().length > 0}>
        <Box
          w="$full"
          overflowX="auto"
          rounded="$lg"
          border={`1px solid ${borderColor()}`}
          bg={cardBg()}
        >
          <Table highlightOnHover dense>
            <Thead>
              <Tr>
                <Th>{t("indexes.storage")}</Th>
                <Th>{t("indexes.driver")}</Th>
                <Th>{t("indexes.status")}</Th>
                <Th>{t("indexes.obj_count")}</Th>
                <Th>{t("indexes.error")}</Th>
                <Th>{t("indexes.updated_at")}</Th>
              </Tr>
            </Thead>
            <Tbody>
              <For each={storages()}>
                {(item) => (
                  <Tr>
                    <Td
                      css={{ fontFamily: "monospace", wordBreak: "break-all" }}
                    >
                      {item.mount_path}
                    </Td>
                    <Td>
                      {item.driver
                        ? t(
                            `drivers.drivers.${item.driver}`,
                            undefined,
                            item.driver,
                          )
                        : "-"}
                    </Td>
                    <Td>
                      <Badge colorScheme={statusColorScheme(item.status)}>
                        {statusLabel(item.status)}
                      </Badge>
                    </Td>
                    <Td>
                      {item.obj_count}
                      <Show
                        when={
                          (item.status === "scanning" ||
                            item.status === "writing") &&
                          (item.scanned_count ?? 0) > 0
                        }
                      >
                        <Text
                          as="span"
                          fontSize="$xs"
                          color="$neutral10"
                          ml="$1"
                        >
                          ({item.scanned_count})
                        </Text>
                      </Show>
                    </Td>
                    <Td maxW="320px" css={{ wordBreak: "break-word" }}>
                      <Show
                        when={(item.error_count ?? 0) > 0 || item.error}
                        fallback="-"
                      >
                        <VStack alignItems="start" spacing="$1">
                          <Show when={(item.error_count ?? 0) > 0}>
                            <Badge
                              colorScheme={
                                item.status === "failed" ? "danger" : "warning"
                              }
                            >
                              {item.error_count}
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
                    <Td css={{ whiteSpace: "nowrap" }}>
                      {item.updated_at
                        ? formatDate(item.updated_at)
                        : item.last_attempt
                          ? formatDate(item.last_attempt)
                          : "-"}
                    </Td>
                  </Tr>
                )}
              </For>
            </Tbody>
          </Table>
        </Box>
      </Show>

      <Show when={errors().length > 0}>
        <VStack w="$full" spacing="$2" alignItems="start">
          <Button
            size="sm"
            variant="subtle"
            colorScheme={status() === "failed" ? "danger" : "warning"}
            onClick={() => setShowErrors((prev) => !prev)}
          >
            {showErrors() ? t("indexes.hide_errors") : t("indexes.show_errors")}{" "}
            ({totalErrorCount()})
          </Button>
          <Show when={showErrors()}>
            <Box
              w="$full"
              maxH="320px"
              overflowY="auto"
              overflowX="auto"
              rounded="$lg"
              border={`1px solid ${borderColor()}`}
              bg={cardBg()}
            >
              <Table dense>
                <Thead>
                  <Tr>
                    <Th>{t("indexes.error_time")}</Th>
                    <Th>{t("indexes.storage")}</Th>
                    <Th>{t("indexes.error_path")}</Th>
                    <Th>{t("indexes.error")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  <For each={errors()}>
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
              <Show when={totalErrorCount() > errors().length}>
                <Text fontSize="$xs" color="$neutral10" px="$3" py="$2">
                  {t("indexes.errors_truncated", {
                    shown: errors().length,
                    total: totalErrorCount(),
                  })}
                </Text>
              </Show>
            </Box>
          </Show>
        </VStack>
      </Show>
    </VStack>
  )
}

export default IndexProgressCard
