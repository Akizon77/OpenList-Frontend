import { createSignal } from "solid-js"
import { me } from "~/store"
import { UserMethods } from "~/types"
import { handleRespWithoutAuthAndNotify } from "~/utils"
import { notificationApi } from "./api"

const POLL_INTERVAL_MS = 60_000

const [unreadCount, setUnreadCount] = createSignal(0)
let inflight = false

export function syncUnreadCount(count: number) {
  const safe = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0))
  setUnreadCount(safe)
}

export async function refreshUnreadCount(): Promise<void> {
  if (!UserMethods.is_admin(me()) || inflight) return
  inflight = true
  try {
    const resp = await notificationApi.unread()
    handleRespWithoutAuthAndNotify(resp, (data) => {
      syncUnreadCount(data?.unread ?? 0)
    })
  } finally {
    inflight = false
  }
}

export function startUnreadPolling(): () => void {
  void refreshUnreadCount()
  const timer = window.setInterval(() => {
    void refreshUnreadCount()
  }, POLL_INTERVAL_MS)
  return () => {
    window.clearInterval(timer)
  }
}

export { unreadCount }
