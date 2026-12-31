import type { PEmptyResp, PResp } from "~/types"
import { r } from "~/utils"
import { buildDeliveryListQuery, buildNotificationListQuery } from "./helpers"
import type {
  DeliveryListData,
  NotificationChannel,
  NotificationListData,
  NotificationListQuery,
  NotificationRule,
  UnreadData,
} from "./types"

const PREFIX = "/admin/notification"

export const notificationApi = {
  list: (query: NotificationListQuery): PResp<NotificationListData> =>
    r.get(`${PREFIX}/list?${buildNotificationListQuery(query)}`),
  unread: (): PResp<UnreadData> => r.get(`${PREFIX}/unread`),
  read: (id: number): PEmptyResp => r.post(`${PREFIX}/read`, { id }),
  delete: (id: number): PEmptyResp => r.post(`${PREFIX}/delete`, { id }),
  listChannels: (): PResp<NotificationChannel[]> =>
    r.get(`${PREFIX}/channel/list`),
  saveChannel: (channel: NotificationChannel): PResp<NotificationChannel> =>
    r.post(`${PREFIX}/channel/save`, channel),
  deleteChannel: (id: number): PEmptyResp =>
    r.post(`${PREFIX}/channel/delete`, { id }),
  testChannel: (id: number): PEmptyResp =>
    r.post(`${PREFIX}/channel/test`, { id }),
  listRules: (): PResp<NotificationRule[]> => r.get(`${PREFIX}/rule/list`),
  saveRules: (rules: NotificationRule[]): PEmptyResp =>
    r.post(`${PREFIX}/rule/save`, { rules }),
  listDeliveries: (page: number, perPage: number): PResp<DeliveryListData> =>
    r.get(`${PREFIX}/delivery/list?${buildDeliveryListQuery(page, perPage)}`),
  retryDelivery: (id: number): PEmptyResp =>
    r.post(`${PREFIX}/delivery/retry`, { id }),
}
