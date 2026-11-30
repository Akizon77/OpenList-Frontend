import { currentLang } from "~/app/i18n"
import type { IndexStatus } from "./progress"

export function isZhLang(): boolean {
  return currentLang().toLowerCase().startsWith("zh")
}

export function tx(zh: string, en: string): string {
  return isZhLang() ? zh : en
}

export type EngineInfo = {
  value: string
  labelZh: string
  labelEn: string
  descZh: string
  descEn: string
  supportsIncremental: boolean
}

export const ENGINE_OPTIONS: EngineInfo[] = [
  {
    value: "database",
    labelZh: "数据库全文索引（推荐）",
    labelEn: "Database full-text (Recommended)",
    descZh:
      "使用数据库存储索引，支持分词检索、按存储独立提交与增量更新，失败目录不会破坏旧索引。",
    descEn:
      "Stores index in the database with full-text search, per-storage atomic updates, and incremental path updates.",
    supportsIncremental: true,
  },
  {
    value: "database_non_full_text",
    labelZh: "数据库普通索引",
    labelEn: "Database standard",
    descZh:
      "轻量级数据库索引，使用子串模糊匹配，支持增量更新与按存储独立提交。",
    descEn:
      "Lightweight database index using substring matching, with per-storage and incremental path updates.",
    supportsIncremental: true,
  },
  {
    value: "bleve",
    labelZh: "Bleve 本地全文引擎",
    labelEn: "Bleve full-text engine",
    descZh:
      "内置本地全文搜索引擎；不支持自动更新和按路径增量更新，每次变更都需要全量重建。",
    descEn:
      "Embedded full-text engine. Does not support auto-update or incremental path updates; requires full rebuilds.",
    supportsIncremental: false,
  },
  {
    value: "meilisearch",
    labelZh: "Meilisearch 外部引擎",
    labelEn: "Meilisearch external engine",
    descZh:
      "连接外部 Meilisearch 服务，适合海量文件的高性能检索，支持增量与自动更新。",
    descEn:
      "External Meilisearch server for high-throughput search across large libraries, with incremental updates.",
    supportsIncremental: true,
  },
  {
    value: "none",
    labelZh: "不启用本地索引",
    labelEn: "Disabled (None)",
    descZh:
      "关闭本地搜索索引。支持原生搜索的存储（例如 Emby）仍可在首页直接实时搜索，不受影响。",
    descEn:
      "Disables local search indexing. Native-search storages (such as Emby) remain directly searchable.",
    supportsIncremental: false,
  },
]

export function getEngineInfo(engine: string): EngineInfo {
  return (
    ENGINE_OPTIONS.find((item) => item.value === engine) ?? {
      value: engine,
      labelZh: engine || "未设置",
      labelEn: engine || "Not set",
      descZh: "",
      descEn: "",
      supportsIncremental: engine !== "bleve" && engine !== "none",
    }
  )
}

export function engineLabel(engine: string): string {
  const info = getEngineInfo(engine)
  return tx(info.labelZh, info.labelEn)
}

export function engineDesc(engine: string): string {
  const info = getEngineInfo(engine)
  return tx(info.descZh, info.descEn)
}

export function statusLabel(status: IndexStatus): string {
  switch (status) {
    case "idle":
      return tx("未索引", "Idle")
    case "pending":
      return tx("排队等待", "Pending")
    case "scanning":
      return tx("扫描中", "Scanning")
    case "writing":
      return tx("写入中", "Writing")
    case "done":
      return tx("已就绪", "Ready")
    case "partial":
      return tx("部分完成", "Partial")
    case "failed":
      return tx("失败", "Failed")
    case "stopped":
      return tx("已停止", "Stopped")
    case "skipped":
      return tx("已跳过", "Skipped")
  }
}

export function skipReasonLabel(reason?: string): string {
  switch (reason) {
    case "disabled":
      return tx("已禁用索引", "Index disabled")
    case "ignored":
      return tx("匹配忽略路径", "Ignored path")
    default:
      return ""
  }
}

export function modeLabel(mode?: string): string {
  switch (mode) {
    case "full":
      return tx("全量重建", "Full rebuild")
    case "update":
      return tx("增量更新", "Incremental update")
    default:
      return mode || ""
  }
}
