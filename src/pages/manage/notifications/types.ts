export type NotificationLevel = "info" | "warning" | "error" | "success"

export type NotificationSource = "emby" | (string & {})

export type NotificationEvent =
  | "success"
  | "failed"
  | "expiring"
  | "expired"
  | "auth"
  | "ffmpeg"
  | "no_video"
  | "recovered"

export const NOTIFICATION_EVENTS: readonly NotificationEvent[] = [
  "success",
  "failed",
  "expiring",
  "expired",
  "auth",
  "ffmpeg",
  "no_video",
  "recovered",
] as const

export const NOTIFICATION_LEVELS: readonly NotificationLevel[] = [
  "info",
  "success",
  "warning",
  "error",
] as const

export const NOTIFICATION_SOURCES: readonly string[] = ["emby"] as const

export interface NotificationItem {
  id: number
  source: NotificationSource
  event: string
  level: NotificationLevel
  title: string
  message: string
  storage_id: number
  count: number
  read: boolean
  created_at: string
  updated_at: string
}

export interface NotificationListData {
  content: NotificationItem[]
  total: number
  unread: number
}

export interface UnreadData {
  unread: number
}

export type ChannelType = "telegram" | "webhook"

export interface NotificationChannel {
  id: number
  name: string
  type: ChannelType
  enabled: boolean
  bot_token: string
  chat_id: string
  topic_id: string
  url: string
  headers: string
  template: string
}

export interface NotificationRule {
  event: string
  inbox: boolean
  push: boolean
  channel_ids: number[]
  interval_hours: number
}

export type DeliveryStatus = "pending" | "sent" | "failed"

export interface NotificationDelivery {
  id: number
  notification_id: number
  channel_id: number
  status: DeliveryStatus
  attempts: number
  error: string
  updated_at: string
}

export interface DeliveryListData {
  content: NotificationDelivery[]
  total: number
}

export interface NotificationListQuery {
  page: number
  per_page: number
  level: string
  unread: boolean
  source: string
}

export const TEMPLATE_PLACEHOLDERS = [
  "title",
  "message",
  "level",
  "event",
  "source",
  "storage_id",
] as const

export const DEFAULT_WEBHOOK_TEMPLATE = JSON.stringify(
  {
    title: "{{title}}",
    message: "{{message}}",
    level: "{{level}}",
    event: "{{event}}",
    source: "{{source}}",
    storage_id: "{{storage_id}}",
  },
  null,
  2,
)

export const SAMPLE_TEMPLATE_VALUES: Record<
  (typeof TEMPLATE_PLACEHOLDERS)[number],
  string
> = {
  title: 'Emby keep-alive "auth" warning',
  message: "Storage #12 returned 401.\nPlease refresh credentials.",
  level: "warning",
  event: "auth",
  source: "emby",
  storage_id: "12",
}
