import {
  DEFAULT_WEBHOOK_TEMPLATE,
  NOTIFICATION_EVENTS,
  SAMPLE_TEMPLATE_VALUES,
  type DeliveryStatus,
  type NotificationChannel,
  type NotificationLevel,
  type NotificationListQuery,
  type NotificationRule,
} from "./types"

export function buildNotificationListQuery(
  query: NotificationListQuery,
): string {
  const params = new URLSearchParams()
  params.set("page", String(Math.max(1, Math.floor(query.page || 1))))
  params.set("per_page", String(Math.max(1, Math.floor(query.per_page || 20))))
  params.set("level", query.level ?? "")
  params.set("unread", query.unread ? "true" : "false")
  params.set("source", query.source ?? "")
  return params.toString()
}

export function buildDeliveryListQuery(page: number, perPage: number): string {
  const params = new URLSearchParams()
  params.set("page", String(Math.max(1, Math.floor(page || 1))))
  params.set("per_page", String(Math.max(1, Math.floor(perPage || 20))))
  return params.toString()
}

export function formatUnreadBadge(count: number): string {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0))
  if (n === 0) return ""
  return n > 99 ? "99+" : String(n)
}

export function escapeJsonStringValue(value: string | number): string {
  return JSON.stringify(String(value)).slice(1, -1)
}

export interface TemplatePreviewResult {
  rendered: string
  valid: boolean
  error: string
}

export function renderTemplatePreview(
  template: string,
  values: Record<string, string | number> = SAMPLE_TEMPLATE_VALUES,
): TemplatePreviewResult {
  const raw = template.trim()
  if (!raw) {
    return {
      rendered: DEFAULT_WEBHOOK_TEMPLATE.replace(
        /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
        (match, key: string) =>
          key in values ? escapeJsonStringValue(values[key]) : match,
      ),
      valid: true,
      error: "",
    }
  }
  const rendered = raw.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (match, key: string) =>
      key in values ? escapeJsonStringValue(values[key]) : match,
  )
  try {
    const parsed = JSON.parse(rendered)
    if (parsed === null || typeof parsed !== "object") {
      return {
        rendered,
        valid: false,
        error: "Template JSON must evaluate to an object or array",
      }
    }
    return {
      rendered: JSON.stringify(parsed, null, 2),
      valid: true,
      error: "",
    }
  } catch (err) {
    return {
      rendered,
      valid: false,
      error: err instanceof Error ? err.message : "Invalid JSON",
    }
  }
}

export interface HeadersValidationResult {
  valid: boolean
  error: string
}

export function validateHeadersJson(raw: string): HeadersValidationResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { valid: true, error: "" }
  }
  try {
    const parsed = JSON.parse(trimmed)
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return { valid: false, error: "object_required" }
    }
    return { valid: true, error: "" }
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "invalid_json",
    }
  }
}

export function defaultRuleForEvent(event: string): NotificationRule {
  const enabledByDefault = event !== "success"
  return {
    event,
    inbox: enabledByDefault,
    push: enabledByDefault,
    channel_ids: [],
    interval_hours: 1,
  }
}

export function normalizeRules(
  incoming?: NotificationRule[] | null,
): NotificationRule[] {
  const byEvent = new Map<string, NotificationRule>()
  for (const rule of incoming ?? []) {
    if (rule && typeof rule.event === "string") {
      byEvent.set(rule.event, rule)
    }
  }
  return NOTIFICATION_EVENTS.map((event) => {
    const existing = byEvent.get(event)
    if (!existing) return defaultRuleForEvent(event)
    const hours = Number(existing.interval_hours)
    return {
      event,
      inbox: Boolean(existing.inbox),
      push: Boolean(existing.push),
      channel_ids: Array.isArray(existing.channel_ids)
        ? [
            ...new Set(
              existing.channel_ids.filter(
                (id) => Number.isFinite(id) && id > 0,
              ),
            ),
          ]
        : [],
      interval_hours: Number.isFinite(hours) && hours >= 0 ? hours : 0,
    }
  })
}

export function createEmptyChannel(
  type: NotificationChannel["type"] = "telegram",
): NotificationChannel {
  return {
    id: 0,
    name: "",
    type,
    enabled: true,
    bot_token: "",
    chat_id: "",
    topic_id: "",
    url: "",
    headers: "",
    template: type === "webhook" ? DEFAULT_WEBHOOK_TEMPLATE : "",
  }
}

export type ChannelValidationIssue =
  | "name_required"
  | "bot_token_required"
  | "chat_id_required"
  | "url_required"
  | "headers_invalid"
  | "template_invalid"

export function validateChannelForm(
  channel: NotificationChannel,
): ChannelValidationIssue | null {
  if (!channel.name.trim()) return "name_required"
  const isNew = channel.id === 0
  if (channel.type === "telegram") {
    if (isNew && !channel.bot_token.trim()) return "bot_token_required"
    if (!channel.chat_id.trim()) return "chat_id_required"
    return null
  }
  if (isNew && !channel.url.trim()) return "url_required"
  if (!validateHeadersJson(channel.headers).valid) return "headers_invalid"
  if (
    channel.template.trim() &&
    !renderTemplatePreview(channel.template).valid
  ) {
    return "template_invalid"
  }
  return null
}

export function levelColorScheme(
  level: NotificationLevel | string,
): "info" | "success" | "warning" | "danger" | "neutral" {
  switch (level) {
    case "info":
      return "info"
    case "success":
      return "success"
    case "warning":
      return "warning"
    case "error":
      return "danger"
    default:
      return "neutral"
  }
}

export function deliveryStatusColorScheme(
  status: DeliveryStatus | string,
): "info" | "success" | "danger" | "neutral" {
  switch (status) {
    case "pending":
      return "info"
    case "sent":
      return "success"
    case "failed":
      return "danger"
    default:
      return "neutral"
  }
}

export function embyKeepaliveHref(storageId: number): string {
  return `/@manage/emby-keepalive?storage_id=${encodeURIComponent(String(storageId))}`
}

export function computePagination(
  total: number,
  page: number,
  perPage: number,
): { page: number; totalPages: number; hasPrev: boolean; hasNext: boolean } {
  const safePerPage = Math.max(1, Math.floor(perPage || 20))
  const safeTotal = Math.max(0, Math.floor(total || 0))
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePerPage))
  const clampedPage = Math.min(Math.max(1, Math.floor(page || 1)), totalPages)
  return {
    page: clampedPage,
    totalPages,
    hasPrev: clampedPage > 1,
    hasNext: clampedPage < totalPages,
  }
}

export function formatNotificationTime(iso?: string): string {
  if (!iso) return "-"
  const parsed = Date.parse(iso)
  if (!Number.isFinite(parsed)) return iso
  return new Date(parsed).toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}
