export type Row = {
  id: number
  mount: string
  disabled: boolean
  status: string
  last: string
  deadline: string
  next: string
  reason: string
  failures: number
  warning: string
  film: string
  position: number
  duration: number
  bytes: number
  running: boolean
}
export type Summary = { content: Row[]; month_bytes: number; timezone: string }
export type Run = {
  id: number
  started: string
  ended: string
  name: string
  bytes: number
  played: number
  retry: number
  result: string
  reason: string
}
export const size = (bytes: number) =>
  bytes > 0 && bytes < 2 ** 20
    ? (bytes / 1024).toFixed(1) + " KiB"
    : bytes >= 2 ** 30
      ? (bytes / 2 ** 30).toFixed(2) + " GiB"
      : (bytes / 2 ** 20).toFixed(1) + " MiB"
export function duration(ticks: number) {
  const s = Math.floor(ticks / 1e7)
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")
}
export function remaining(date: string, unit: string, now = Date.now()) {
  if (!date || date.startsWith("0001")) return ""
  const ms = Date.parse(date) - now
  return ms > 0 ? " · " + Math.ceil(ms / 86400000) + unit : ""
}
