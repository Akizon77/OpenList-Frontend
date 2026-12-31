import { currentLang } from "~/app/i18n"
import type { ChannelType, DeliveryStatus, NotificationLevel } from "./types"

export function isZhLang(): boolean {
  return currentLang().toLowerCase().startsWith("zh")
}

export function tx(zh: string, en: string): string {
  return isZhLang() ? zh : en
}

export function levelLabel(level: NotificationLevel | string): string {
  switch (level) {
    case "info":
      return tx("信息", "Info")
    case "success":
      return tx("成功", "Success")
    case "warning":
      return tx("警告", "Warning")
    case "error":
      return tx("错误", "Error")
    default:
      return level || tx("未知", "Unknown")
  }
}

export function sourceLabel(source: string): string {
  switch (source) {
    case "emby":
      return "Emby"
    default:
      return source || tx("系统", "System")
  }
}

export function eventLabel(event: string): string {
  switch (event) {
    case "success":
      return tx("保活成功", "Success")
    case "failed":
      return tx("保活失败", "Failed")
    case "expiring":
      return tx("即将过期", "Expiring")
    case "expired":
      return tx("已过期", "Expired")
    case "auth":
      return tx("鉴权异常", "Auth Error")
    case "ffmpeg":
      return tx("FFmpeg 异常", "FFmpeg Error")
    case "no_video":
      return tx("未找到视频", "No Video Found")
    case "recovered":
      return tx("已恢复", "Recovered")
    default:
      return event
  }
}

export function eventDesc(event: string): string {
  switch (event) {
    case "success":
      return tx(
        "常规保活任务执行成功（默认关闭，避免打扰）",
        "Routine keep-alive succeeded (off by default to reduce noise)",
      )
    case "failed":
      return tx(
        "保活请求或播放流程失败",
        "Keep-alive request or playback attempt failed",
      )
    case "expiring":
      return tx(
        "凭据或保活窗口即将到期",
        "Credentials or keep-alive window is about to expire",
      )
    case "expired":
      return tx(
        "凭据或保活状态已过期",
        "Credentials or keep-alive status has expired",
      )
    case "auth":
      return tx(
        "登录态失效或鉴权被拒绝",
        "Authentication expired or was rejected",
      )
    case "ffmpeg":
      return tx(
        "FFmpeg 探测或推流/拉流失败",
        "FFmpeg probe or stream execution failed",
      )
    case "no_video":
      return tx(
        "存储中未找到可用于保活的视频文件",
        "No usable video file found in storage for keep-alive",
      )
    case "recovered":
      return tx(
        "此前异常的存储已恢复正常",
        "Previously failing storage has recovered",
      )
    default:
      return ""
  }
}

export function channelTypeLabel(type: ChannelType | string): string {
  switch (type) {
    case "telegram":
      return "Telegram"
    case "webhook":
      return "Webhook"
    default:
      return type
  }
}

export function deliveryStatusLabel(status: DeliveryStatus | string): string {
  switch (status) {
    case "pending":
      return tx("等待中", "Pending")
    case "sent":
      return tx("已发送", "Sent")
    case "failed":
      return tx("失败", "Failed")
    default:
      return status
  }
}
