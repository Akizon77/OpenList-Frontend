import { currentLang } from "~/app/i18n"
import { objStore, selectedObjs } from "~/store"
import { removalMode } from "~/utils/emby"

export const selectedRemovalMode = () =>
  removalMode(objStore.provider, selectedObjs())

const isChinese = () => currentLang().toLowerCase().startsWith("zh")

export const resumeRemovalLabel = () =>
  isChinese() ? "从继续观看移除" : "Remove from Continue Watching"

export const resumeRemovalPrompt = () =>
  isChinese()
    ? "确定从此 Emby 账号的「继续观看」中移除所选记录？播放进度会保留，媒体文件不会被删除。"
    : "Remove the selected items from Continue Watching for this Emby account? Playback progress and media files will be kept."
