export type IndexStatus =
  | "idle"
  | "scanning"
  | "writing"
  | "done"
  | "partial"
  | "failed"
  | "stopped"
  | "pending"
  | "skipped"

export type StorageIndexStatus = {
  mount_path: string
  driver?: string
  status: IndexStatus
  skip_reason?: "disabled" | "ignored" | string
  native_search?: boolean
  obj_count: number
  scanned_count?: number
  scanned_dirs?: number
  error_count?: number
  error?: string
  updated_at?: string | null
  last_attempt?: string | null
}

export type IndexErrorItem = {
  storage?: string
  path: string
  error: string
  time: string
}

export type IndexProgress = {
  obj_count: number
  scanned_count?: number
  scanned_dirs?: number
  written_count?: number
  write_total?: number
  is_done: boolean
  status?: IndexStatus
  mode?: "full" | "update" | string
  supports_update?: boolean
  started_at?: string | null
  updated_at?: string | null
  last_done_time: string | null
  last_attempt_time?: string | null
  current_storage?: string
  current_path?: string
  total_storages?: number
  done_storages?: number
  failed_storages?: number
  error_count?: number
  error: string
  storages?: StorageIndexStatus[]
  errors?: IndexErrorItem[]
}

export type ManualScanProgress = {
  obj_count: number
  is_done: boolean
  target_path?: string
  current_path?: string
}

export type BadgeColorScheme =
  "info" | "success" | "warning" | "danger" | "neutral"

export function resolveIndexStatus(progress: IndexProgress): IndexStatus {
  if (progress.status) {
    return progress.status
  }
  if (!progress.is_done) {
    return "scanning"
  }
  if (progress.error) {
    if (
      progress.last_done_time &&
      progress.last_attempt_time &&
      progress.last_done_time === progress.last_attempt_time
    ) {
      return "partial"
    }
    return "failed"
  }
  return progress.last_done_time ? "done" : "idle"
}

export function isIndexRunning(progress?: IndexProgress): boolean {
  if (!progress) {
    return false
  }
  return (
    !progress.is_done ||
    progress.status === "scanning" ||
    progress.status === "writing"
  )
}

export function statusColorScheme(status: IndexStatus): BadgeColorScheme {
  switch (status) {
    case "done":
      return "success"
    case "scanning":
    case "writing":
      return "info"
    case "partial":
    case "stopped":
      return "warning"
    case "failed":
      return "danger"
    default:
      return "neutral"
  }
}

export function statusIconColor(
  status: IndexStatus,
  hasError: boolean,
): string {
  switch (status) {
    case "failed":
      return "$danger9"
    case "partial":
    case "stopped":
      return "$warning9"
    case "scanning":
    case "writing":
      return hasError ? "$warning9" : "$info9"
    case "done":
      return "$success9"
    case "idle":
      return "$neutral9"
    default:
      return "$info9"
  }
}

export function supportsIncrementalUpdate(
  progress?: IndexProgress,
  searchEngine?: string,
): boolean {
  if (typeof progress?.supports_update === "boolean") {
    return progress.supports_update
  }
  return Boolean(
    searchEngine && searchEngine !== "none" && searchEngine !== "bleve",
  )
}

/**
 * Returns a 0-100 percentage when a deterministic progress ratio is known,
 * or null when the progress bar should render in indeterminate mode.
 */
export function computeProgressPercent(progress: IndexProgress): number | null {
  if (!isIndexRunning(progress)) {
    return null
  }
  const status = resolveIndexStatus(progress)
  const total = progress.total_storages ?? 0
  const completed =
    (progress.done_storages ?? 0) + (progress.failed_storages ?? 0)
  const writeTotal = progress.write_total ?? 0
  const written = progress.written_count ?? 0

  if (status === "writing" && writeTotal > 0) {
    const writeRatio = Math.min(1, Math.max(0, written / writeTotal))
    if (progress.mode === "full" && total > 1) {
      return Math.min(99, Math.round(((completed + writeRatio) / total) * 100))
    }
    return Math.min(100, Math.round(writeRatio * 100))
  }

  if (progress.mode === "full" && total > 1 && completed > 0) {
    return Math.min(99, Math.round((completed / total) * 100))
  }

  return null
}

export function formatElapsed(
  startedAt?: string | null,
  nowMs = Date.now(),
): string {
  if (!startedAt) {
    return ""
  }
  const startMs = Date.parse(startedAt)
  if (Number.isNaN(startMs)) {
    return ""
  }
  const totalSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`
  }
  return `${pad(minutes)}:${pad(seconds)}`
}

export function formatScanRate(
  scannedCount?: number,
  startedAt?: string | null,
  nowMs = Date.now(),
): number | null {
  if (!scannedCount || scannedCount <= 0 || !startedAt) {
    return null
  }
  const startMs = Date.parse(startedAt)
  if (Number.isNaN(startMs)) {
    return null
  }
  const elapsedSeconds = (nowMs - startMs) / 1000
  if (elapsedSeconds < 1) {
    return null
  }
  return Math.max(1, Math.round(scannedCount / elapsedSeconds))
}

export function formatNumber(n?: number | null): string {
  if (typeof n !== "number" || !Number.isFinite(n)) {
    return "0"
  }
  return n.toLocaleString()
}
