import { currentLang } from "~/app/i18n"
export const tx = (zh: string, en: string) =>
  currentLang().toLowerCase().startsWith("zh") ? zh : en
const names: Record<string, [string, string]> = {
  disabled: ["未启用", "Off"],
  scheduled: ["已计划", "Scheduled"],
  pending: ["待查历史", "Pending"],
  playing: ["播放中", "Playing"],
  picking: ["选片中", "Selecting"],
  checking: ["查询中", "Checking"],
  paused: ["已暂停", "Paused"],
  verifying: ["核验中", "Verifying"],
  retry: ["等待重试", "Retrying"],
  failed: ["失败", "Failed"],
  watched: ["已检测到观看", "Watched"],
  success: ["成功", "Completed"],
  cancelled: ["已取消", "Cancelled"],
  interrupted: ["已中断", "Interrupted"],
  checked: ["已查历史", "Checked"],
  expired: ["已逾期", "Overdue"],
  expiring: ["即将到期", "Expiring"],
}
export const label = (key: string) => (names[key] ? tx(...names[key]) : key)
