import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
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
  Select,
  SelectContent,
  SelectIcon,
  SelectListbox,
  SelectOption,
  SelectOptionIndicator,
  SelectOptionText,
  SelectTrigger,
  SelectValue,
  SimpleGrid,
  Spinner,
  Switch as HopeSwitch,
  Text,
  Textarea,
  useColorModeValue,
  VStack,
} from "@hope-ui/solid"
import {
  BsArrowClockwise,
  BsCodeSlash,
  BsEye,
  BsEyeSlash,
  BsGlobe2,
  BsPencil,
  BsPlusLg,
  BsSend,
  BsShieldLock,
  BsTelegram,
} from "solid-icons/bs"
import { createMemo, createSignal, For, Show } from "solid-js"
import { useFetch, useListFetch } from "~/hooks"
import type { PEmptyResp, PResp } from "~/types"
import { handleResp, notify } from "~/utils"
import { DeletePopover } from "../common/DeletePopover"
import { notificationApi } from "./api"
import {
  createEmptyChannel,
  renderTemplatePreview,
  validateChannelForm,
  validateHeadersJson,
  type ChannelValidationIssue,
} from "./helpers"
import { channelTypeLabel, tx } from "./i18n"
import {
  DEFAULT_WEBHOOK_TEMPLATE,
  TEMPLATE_PLACEHOLDERS,
  type ChannelType,
  type NotificationChannel,
} from "./types"

function validationMessage(issue: ChannelValidationIssue): string {
  switch (issue) {
    case "name_required":
      return tx("请填写渠道名称", "Channel name is required")
    case "bot_token_required":
      return tx(
        "新建 Telegram 渠道必须填写 Bot Token",
        "Bot token is required for a new Telegram channel",
      )
    case "chat_id_required":
      return tx("请填写 Chat ID", "Chat ID is required")
    case "url_required":
      return tx(
        "新建 Webhook 渠道必须填写 URL",
        "Webhook URL is required for a new channel",
      )
    case "headers_invalid":
      return tx(
        "Headers 必须是有效的 JSON 对象",
        "Headers must be a valid JSON object",
      )
    case "template_invalid":
      return tx(
        "模板渲染后的内容必须是有效的 JSON",
        "Template must render to valid JSON",
      )
  }
}

export interface ChannelsTabProps {
  channels: NotificationChannel[]
  loading: boolean
  onReload: () => Promise<void>
}

export const ChannelsTab = (props: ChannelsTabProps) => {
  const cardBg = useColorModeValue("$loContrast", "$neutral3")
  const subtleBg = useColorModeValue("$neutral2", "$neutral4")
  const borderColor = useColorModeValue("$neutral5", "$neutral6")
  const codeBg = useColorModeValue("$neutral2", "$neutral1")

  const [modalOpen, setModalOpen] = createSignal(false)
  const [draft, setDraft] = createSignal<NotificationChannel>(
    createEmptyChannel("telegram"),
  )
  const [showBotToken, setShowBotToken] = createSignal(false)
  const [formError, setFormError] = createSignal("")

  const [saving, saveReq] = useFetch(
    (channel: NotificationChannel): PResp<NotificationChannel> =>
      notificationApi.saveChannel(channel),
  )
  const [togglingId, toggleReq] = useListFetch(
    (_id: number, channel: NotificationChannel): PResp<NotificationChannel> =>
      notificationApi.saveChannel(channel),
  )
  const [testingId, testReq] = useListFetch((id: number): PEmptyResp =>
    notificationApi.testChannel(id),
  )
  const [deletingId, deleteReq] = useListFetch((id: number): PEmptyResp =>
    notificationApi.deleteChannel(id),
  )

  const isEditing = createMemo(() => draft().id > 0)

  const headersCheck = createMemo(() => validateHeadersJson(draft().headers))
  const templatePreview = createMemo(() =>
    renderTemplatePreview(draft().template),
  )

  const openCreate = (type: ChannelType) => {
    setDraft(createEmptyChannel(type))
    setShowBotToken(false)
    setFormError("")
    setModalOpen(true)
  }

  const openEdit = (channel: NotificationChannel) => {
    setDraft({
      ...channel,
      bot_token: "",
      url: "",
      headers: "",
      template: channel.template ?? "",
    })
    setShowBotToken(false)
    setFormError("")
    setModalOpen(true)
  }

  const updateDraft = <K extends keyof NotificationChannel>(
    key: K,
    value: NotificationChannel[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    if (formError()) setFormError("")
  }

  const handleTypeChange = (nextType: ChannelType) => {
    setDraft((prev) => ({
      ...prev,
      type: nextType,
      template:
        nextType === "webhook" && !prev.template.trim()
          ? DEFAULT_WEBHOOK_TEMPLATE
          : prev.template,
    }))
    setFormError("")
  }

  const insertPlaceholder = (placeholder: string) => {
    const token = `{{${placeholder}}}`
    setDraft((prev) => {
      const base = prev.template || DEFAULT_WEBHOOK_TEMPLATE
      const separator = base.endsWith("\n") ? "" : "\n"
      return { ...prev, template: `${base}${separator}${token}` }
    })
  }

  const handleSave = async () => {
    const current = draft()
    const payload: NotificationChannel = {
      ...current,
      name: current.name.trim(),
      bot_token: current.bot_token.trim(),
      chat_id: current.chat_id.trim(),
      topic_id: current.topic_id.trim(),
      url: current.url.trim(),
      headers: current.headers.trim(),
      template: current.template.trim(),
    }
    const issue = validateChannelForm(payload)
    if (issue) {
      setFormError(validationMessage(issue))
      return
    }
    const resp = await saveReq(payload)
    handleResp(resp, async () => {
      notify.success(tx("渠道已保存", "Channel saved"))
      setModalOpen(false)
      await props.onReload()
    })
  }

  const handleToggleEnabled = async (channel: NotificationChannel) => {
    const payload: NotificationChannel = {
      ...channel,
      enabled: !channel.enabled,
      bot_token: "",
      url: "",
      headers: "",
    }
    const resp = await toggleReq(channel.id, payload)
    handleResp(resp, async () => {
      notify.success(
        payload.enabled
          ? tx("渠道已启用", "Channel enabled")
          : tx("渠道已停用", "Channel disabled"),
      )
      await props.onReload()
    })
  }

  const handleTest = async (channel: NotificationChannel) => {
    const resp = await testReq(channel.id)
    handleResp(resp, () => {
      notify.success(
        tx(
          `测试消息已发送到「${channel.name}」`,
          `Test notification sent to "${channel.name}"`,
        ),
      )
    })
  }

  const handleDelete = async (channel: NotificationChannel) => {
    const resp = await deleteReq(channel.id)
    handleResp(resp, async () => {
      notify.success(tx("渠道已删除", "Channel deleted"))
      await props.onReload()
    })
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
          <Heading size="sm">{tx("推送渠道", "Delivery channels")}</Heading>
          <Text fontSize="$sm" color="$neutral11">
            {tx(
              "配置 Telegram Bot 或 Webhook 推送；敏感字段服务端已脱敏，编辑时留空会保留原值。",
              "Configure Telegram Bot or Webhook targets. Secret fields are redacted; leave blank when editing to preserve saved values.",
            )}
          </Text>
        </VStack>
        <HStack spacing="$2" wrap="wrap">
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            leftIcon={<BsArrowClockwise />}
            loading={props.loading}
            onClick={() => void props.onReload()}
          >
            {tx("刷新", "Refresh")}
          </Button>
          <Button
            size="sm"
            colorScheme="info"
            leftIcon={<BsPlusLg />}
            onClick={() => openCreate("telegram")}
          >
            Telegram
          </Button>
          <Button
            size="sm"
            colorScheme="accent"
            leftIcon={<BsPlusLg />}
            onClick={() => openCreate("webhook")}
          >
            Webhook
          </Button>
        </HStack>
      </Flex>

      <Show
        when={!props.loading || props.channels.length > 0}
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
          when={props.channels.length > 0}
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
                {tx("尚未添加推送渠道", "No delivery channels configured")}
              </Heading>
              <Text fontSize="$sm" color="$neutral10">
                {tx(
                  "添加一个 Telegram 或 Webhook 渠道，以便在规则启用推送时接收通知。",
                  "Add a Telegram or Webhook channel to receive pushed notifications.",
                )}
              </Text>
            </VStack>
          }
        >
          <SimpleGrid columns={{ "@initial": 1, "@lg": 2 }} gap="$4">
            <For each={props.channels}>
              {(channel) => (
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
                      alignItems="start"
                      gap="$2"
                    >
                      <HStack spacing="$2_5" minW="0">
                        <Box
                          p="$2"
                          rounded="$lg"
                          bg={subtleBg()}
                          color={
                            channel.type === "telegram" ? "$info9" : "$accent9"
                          }
                          flexShrink={0}
                        >
                          <Icon
                            as={
                              channel.type === "telegram"
                                ? BsTelegram
                                : BsGlobe2
                            }
                            boxSize="$5"
                          />
                        </Box>
                        <VStack alignItems="start" spacing="$0_5" minW="0">
                          <HStack spacing="$2" wrap="wrap">
                            <Text fontWeight="$semibold" noOfLines={1}>
                              {channel.name}
                            </Text>
                            <Badge
                              colorScheme={
                                channel.type === "telegram" ? "info" : "accent"
                              }
                            >
                              {channelTypeLabel(channel.type)}
                            </Badge>
                          </HStack>
                          <Text fontSize="$xs" color="$neutral10">
                            ID #{channel.id}
                          </Text>
                        </VStack>
                      </HStack>

                      <HStack spacing="$2" flexShrink={0}>
                        <Text fontSize="$xs" color="$neutral11">
                          {channel.enabled
                            ? tx("已启用", "Enabled")
                            : tx("已停用", "Disabled")}
                        </Text>
                        <HopeSwitch
                          size="sm"
                          checked={channel.enabled}
                          disabled={togglingId() === channel.id}
                          onChange={() => void handleToggleEnabled(channel)}
                        />
                      </HStack>
                    </Flex>

                    <Box p="$2_5" rounded="$lg" bg={subtleBg()} fontSize="$xs">
                      <Show
                        when={channel.type === "telegram"}
                        fallback={
                          <VStack alignItems="start" spacing="$1">
                            <HStack spacing="$1_5" color="$neutral11">
                              <Icon as={BsShieldLock} />
                              <Text>
                                {tx(
                                  "URL 与 Headers 已脱敏隐藏",
                                  "URL & headers are redacted for security",
                                )}
                              </Text>
                            </HStack>
                            <Text color="$neutral10">
                              {channel.template.trim()
                                ? tx(
                                    "已配置自定义 JSON 模板",
                                    "Custom JSON template configured",
                                  )
                                : tx(
                                    "使用默认 JSON 模板",
                                    "Using default JSON template",
                                  )}
                            </Text>
                          </VStack>
                        }
                      >
                        <VStack alignItems="start" spacing="$1">
                          <Text color="$neutral11">
                            Chat ID: <b>{channel.chat_id || "-"}</b>
                            <Show when={channel.topic_id}>
                              {" · "}Topic ID: <b>{channel.topic_id}</b>
                            </Show>
                          </Text>
                          <HStack spacing="$1_5" color="$neutral10">
                            <Icon as={BsShieldLock} />
                            <Text>
                              {tx(
                                "Bot Token 已脱敏隐藏",
                                "Bot Token is redacted for security",
                              )}
                            </Text>
                          </HStack>
                        </VStack>
                      </Show>
                    </Box>

                    <HStack spacing="$2" justifyContent="flex-end" wrap="wrap">
                      <Button
                        size="xs"
                        variant="outline"
                        colorScheme="info"
                        leftIcon={<BsSend />}
                        loading={testingId() === channel.id}
                        onClick={() => void handleTest(channel)}
                      >
                        {tx("测试", "Test")}
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        colorScheme="neutral"
                        leftIcon={<BsPencil />}
                        onClick={() => openEdit(channel)}
                      >
                        {tx("编辑", "Edit")}
                      </Button>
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
                          name={channel.name}
                          loading={deletingId() === channel.id}
                          onClick={() => void handleDelete(channel)}
                        />
                      </Box>
                    </HStack>
                  </VStack>
                </Box>
              )}
            </For>
          </SimpleGrid>
        </Show>
      </Show>

      <Modal
        opened={modalOpen()}
        onClose={() => setModalOpen(false)}
        size="xl"
        scrollBehavior="inside"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalCloseButton />
          <ModalHeader>
            {isEditing()
              ? tx("编辑推送渠道", "Edit delivery channel")
              : tx("新建推送渠道", "Create delivery channel")}
          </ModalHeader>
          <ModalBody>
            <VStack spacing="$4" alignItems="stretch">
              <Show when={formError()}>
                <Alert status="danger">
                  <AlertIcon />
                  <AlertDescription>{formError()}</AlertDescription>
                </Alert>
              </Show>

              <Show when={isEditing()}>
                <Alert status="info">
                  <AlertIcon />
                  <AlertDescription fontSize="$sm">
                    {tx(
                      "出于安全考虑，已保存的敏感字段不会返回。留空将保留原配置；「测试」按钮仅测试已保存的配置。",
                      "Saved secret fields are redacted. Leave them blank to keep existing values. The Test button tests the saved configuration.",
                    )}
                  </AlertDescription>
                </Alert>
              </Show>

              <SimpleGrid columns={{ "@initial": 1, "@sm": 2 }} gap="$3">
                <FormControl required>
                  <FormLabel>{tx("渠道名称", "Channel name")}</FormLabel>
                  <Input
                    value={draft().name}
                    placeholder={tx("例如：运维告警群", "e.g. Ops alerts")}
                    onInput={(e) => updateDraft("name", e.currentTarget.value)}
                  />
                </FormControl>

                <FormControl required>
                  <FormLabel>{tx("渠道类型", "Channel type")}</FormLabel>
                  <Select
                    value={draft().type}
                    disabled={isEditing()}
                    onChange={(val) => handleTypeChange(val as ChannelType)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                      <SelectIcon />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectListbox>
                        <SelectOption value="telegram">
                          <SelectOptionText>Telegram</SelectOptionText>
                          <SelectOptionIndicator />
                        </SelectOption>
                        <SelectOption value="webhook">
                          <SelectOptionText>Webhook</SelectOptionText>
                          <SelectOptionIndicator />
                        </SelectOption>
                      </SelectListbox>
                    </SelectContent>
                  </Select>
                </FormControl>
              </SimpleGrid>

              <HStack
                justifyContent="space-between"
                p="$2_5"
                rounded="$lg"
                bg={subtleBg()}
              >
                <Text fontSize="$sm" fontWeight="$medium">
                  {tx("启用此渠道", "Enable this channel")}
                </Text>
                <HopeSwitch
                  checked={draft().enabled}
                  onChange={(e: { currentTarget: HTMLInputElement }) =>
                    updateDraft("enabled", Boolean(e.currentTarget?.checked))
                  }
                />
              </HStack>

              <Show when={draft().type === "telegram"}>
                <FormControl required={!isEditing()}>
                  <FormLabel>Bot Token</FormLabel>
                  <HStack spacing="$2">
                    <Input
                      type={showBotToken() ? "text" : "password"}
                      value={draft().bot_token}
                      placeholder={
                        isEditing()
                          ? tx(
                              "已保存（留空保持不变）",
                              "Saved (leave blank to keep unchanged)",
                            )
                          : "123456:ABC-DEF..."
                      }
                      onInput={(e) =>
                        updateDraft("bot_token", e.currentTarget.value)
                      }
                    />
                    <Button
                      variant="outline"
                      colorScheme="neutral"
                      onClick={() => setShowBotToken((v) => !v)}
                      aria-label={tx(
                        "显示或隐藏 Token",
                        "Toggle token visibility",
                      )}
                    >
                      <Icon as={showBotToken() ? BsEyeSlash : BsEye} />
                    </Button>
                  </HStack>
                </FormControl>

                <SimpleGrid columns={{ "@initial": 1, "@sm": 2 }} gap="$3">
                  <FormControl required>
                    <FormLabel>Chat ID</FormLabel>
                    <Input
                      value={draft().chat_id}
                      placeholder="-1001234567890"
                      onInput={(e) =>
                        updateDraft("chat_id", e.currentTarget.value)
                      }
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel>
                      {tx("Topic ID（可选）", "Topic ID (optional)")}
                    </FormLabel>
                    <Input
                      value={draft().topic_id}
                      placeholder="42"
                      onInput={(e) =>
                        updateDraft("topic_id", e.currentTarget.value)
                      }
                    />
                  </FormControl>
                </SimpleGrid>
              </Show>

              <Show when={draft().type === "webhook"}>
                <FormControl required={!isEditing()}>
                  <FormLabel>Webhook URL</FormLabel>
                  <Input
                    type="password"
                    value={draft().url}
                    placeholder={
                      isEditing()
                        ? tx(
                            "已保存（留空保持不变）",
                            "Saved (leave blank to keep unchanged)",
                          )
                        : "https://example.com/webhook"
                    }
                    onInput={(e) => updateDraft("url", e.currentTarget.value)}
                  />
                </FormControl>

                <FormControl invalid={!headersCheck().valid}>
                  <FormLabel>
                    {tx(
                      "请求头 Headers（JSON 对象，可选）",
                      "Headers (JSON object, optional)",
                    )}
                  </FormLabel>
                  <Textarea
                    rows={3}
                    fontFamily="monospace"
                    fontSize="$xs"
                    value={draft().headers}
                    placeholder={
                      isEditing()
                        ? tx(
                            "已保存（留空保持不变），或填入新的 JSON 对象覆盖",
                            "Saved (leave blank to keep unchanged), or enter a JSON object to replace",
                          )
                        : '{"Authorization": "Bearer ..."}'
                    }
                    onInput={(e) =>
                      updateDraft("headers", e.currentTarget.value)
                    }
                  />
                  <Show when={!headersCheck().valid}>
                    <FormHelperText color="$danger11">
                      {tx(
                        '请输入有效的 JSON 对象，例如 {"X-Token": "abc"}',
                        'Enter a valid JSON object, e.g. {"X-Token": "abc"}',
                      )}
                    </FormHelperText>
                  </Show>
                </FormControl>

                <FormControl invalid={!templatePreview().valid}>
                  <Flex
                    justifyContent="space-between"
                    alignItems="center"
                    wrap="wrap"
                    gap="$2"
                    mb="$1"
                  >
                    <FormLabel mb="0">
                      {tx("JSON 模板（可选）", "JSON template (optional)")}
                    </FormLabel>
                    <Button
                      size="xs"
                      variant="ghost"
                      colorScheme="info"
                      onClick={() =>
                        updateDraft("template", DEFAULT_WEBHOOK_TEMPLATE)
                      }
                    >
                      {tx("重置默认模板", "Reset default")}
                    </Button>
                  </Flex>
                  <Textarea
                    rows={7}
                    fontFamily="monospace"
                    fontSize="$xs"
                    value={draft().template}
                    placeholder={DEFAULT_WEBHOOK_TEMPLATE}
                    onInput={(e) =>
                      updateDraft("template", e.currentTarget.value)
                    }
                  />
                  <HStack spacing="$1_5" wrap="wrap" mt="$2">
                    <Text fontSize="$xs" color="$neutral10">
                      {tx("占位符：", "Placeholders:")}
                    </Text>
                    <For each={TEMPLATE_PLACEHOLDERS}>
                      {(ph) => (
                        <Button
                          size="xs"
                          variant="subtle"
                          colorScheme="neutral"
                          onClick={() => insertPlaceholder(ph)}
                        >
                          {`{{${ph}}}`}
                        </Button>
                      )}
                    </For>
                  </HStack>
                  <FormHelperText>
                    {tx(
                      "占位符需放在 JSON 字符串内，发送时会自动进行 JSON 字符串转义。",
                      "Place placeholders inside JSON strings; values are automatically JSON-escaped when rendered.",
                    )}
                  </FormHelperText>
                </FormControl>

                <Box
                  p="$3"
                  rounded="$lg"
                  border={`1px solid ${borderColor()}`}
                  bg={codeBg()}
                >
                  <Flex
                    justifyContent="space-between"
                    alignItems="center"
                    mb="$2"
                  >
                    <HStack spacing="$1_5">
                      <Icon as={BsCodeSlash} color="$neutral11" />
                      <Text fontSize="$xs" fontWeight="$semibold">
                        {tx("模板预览（已转义）", "Template preview (escaped)")}
                      </Text>
                    </HStack>
                    <Badge
                      colorScheme={
                        templatePreview().valid ? "success" : "danger"
                      }
                    >
                      {templatePreview().valid
                        ? tx("JSON 有效", "Valid JSON")
                        : tx("JSON 无效", "Invalid JSON")}
                    </Badge>
                  </Flex>
                  <Box
                    as="pre"
                    m="0"
                    fontSize="$xs"
                    fontFamily="monospace"
                    overflowX="auto"
                    maxH="180px"
                    overflowY="auto"
                    css={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                  >
                    {templatePreview().rendered}
                  </Box>
                  <Show when={!templatePreview().valid}>
                    <Text fontSize="$xs" color="$danger11" mt="$1_5">
                      {templatePreview().error}
                    </Text>
                  </Show>
                </Box>
              </Show>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <HStack spacing="$2">
              <Button
                variant="outline"
                colorScheme="neutral"
                onClick={() => setModalOpen(false)}
              >
                {tx("取消", "Cancel")}
              </Button>
              <Button
                colorScheme="info"
                loading={Boolean(saving())}
                onClick={() => void handleSave()}
              >
                {tx("保存渠道", "Save channel")}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  )
}
