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
  obj_count: number
  scanned_count?: number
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
  is_done: boolean
  status?: IndexStatus
  mode?: "full" | "update" | string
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
      return hasError ? "$warning9" : "$accent9"
    case "idle":
      return "$neutral9"
    default:
      return "$accent9"
  }
}
