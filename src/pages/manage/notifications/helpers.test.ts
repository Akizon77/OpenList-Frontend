import { describe, expect, it } from "vitest"
import {
  buildDeliveryListQuery,
  buildNotificationListQuery,
  computePagination,
  createEmptyChannel,
  embyKeepaliveHref,
  escapeJsonStringValue,
  formatUnreadBadge,
  normalizeRules,
  renderTemplatePreview,
  validateChannelForm,
  validateHeadersJson,
} from "./helpers"
import { NOTIFICATION_EVENTS } from "./types"

describe("notification center helpers", () => {
  it("builds list queries matching backend contract", () => {
    expect(
      buildNotificationListQuery({
        page: 2,
        per_page: 20,
        level: "warning",
        unread: false,
        source: "emby",
      }),
    ).toBe("page=2&per_page=20&level=warning&unread=false&source=emby")

    expect(
      buildNotificationListQuery({
        page: 0,
        per_page: 0,
        level: "",
        unread: true,
        source: "",
      }),
    ).toBe("page=1&per_page=20&level=&unread=true&source=")

    expect(buildDeliveryListQuery(3, 15)).toBe("page=3&per_page=15")
  })

  it("formats unread badges safely", () => {
    expect(formatUnreadBadge(0)).toBe("")
    expect(formatUnreadBadge(-3)).toBe("")
    expect(formatUnreadBadge(7)).toBe("7")
    expect(formatUnreadBadge(99)).toBe("99")
    expect(formatUnreadBadge(100)).toBe("99+")
  })

  it("escapes placeholder values inside JSON strings", () => {
    expect(escapeJsonStringValue('line1\n"quoted"\\path')).toBe(
      'line1\\n\\"quoted\\"\\\\path',
    )

    const preview = renderTemplatePreview(
      '{"title":"{{title}}","body":"{{message}}","sid":"{{storage_id}}"}',
      {
        title: 'Auth "expired"',
        message: "line 1\nline 2",
        storage_id: 42,
      },
    )
    expect(preview.valid).toBe(true)
    expect(JSON.parse(preview.rendered)).toEqual({
      title: 'Auth "expired"',
      body: "line 1\nline 2",
      sid: "42",
    })

    const bad = renderTemplatePreview('{"title": "{{title}}"', {
      title: "broken",
    })
    expect(bad.valid).toBe(false)
    expect(bad.error.length).toBeGreaterThan(0)
  })

  it("validates webhook headers JSON", () => {
    expect(validateHeadersJson("").valid).toBe(true)
    expect(validateHeadersJson('{"Authorization":"Bearer abc"}').valid).toBe(
      true,
    )
    expect(validateHeadersJson('["not","object"]').valid).toBe(false)
    expect(validateHeadersJson("null").valid).toBe(false)
    expect(validateHeadersJson("{invalid").valid).toBe(false)
  })

  it("normalizes all 8 exact events with success off by default", () => {
    const rules = normalizeRules([
      {
        event: "auth",
        inbox: true,
        push: false,
        channel_ids: [2, 2, 0, -1],
        interval_hours: 6,
      },
    ])
    expect(rules.map((r) => r.event)).toEqual([...NOTIFICATION_EVENTS])
    expect(rules.find((r) => r.event === "success")).toEqual({
      event: "success",
      inbox: false,
      push: false,
      channel_ids: [],
      interval_hours: 1,
    })
    expect(rules.find((r) => r.event === "failed")).toMatchObject({
      inbox: true,
      push: true,
      channel_ids: [],
    })
    expect(rules.find((r) => r.event === "auth")).toEqual({
      event: "auth",
      inbox: true,
      push: false,
      channel_ids: [2],
      interval_hours: 6,
    })
  })

  it("validates channel secrets differently for create vs edit", () => {
    const newTg = createEmptyChannel("telegram")
    newTg.name = "My TG"
    newTg.chat_id = "123456"
    expect(validateChannelForm(newTg)).toBe("bot_token_required")

    const editTg = { ...newTg, id: 5, bot_token: "" }
    expect(validateChannelForm(editTg)).toBeNull()

    const newWh = createEmptyChannel("webhook")
    newWh.name = "Ops Hook"
    expect(validateChannelForm(newWh)).toBe("url_required")

    const editWh = { ...newWh, id: 3, url: "", headers: "" }
    expect(validateChannelForm(editWh)).toBeNull()
    expect(validateChannelForm({ ...editWh, headers: "[]" })).toBe(
      "headers_invalid",
    )
    expect(validateChannelForm({ ...editWh, template: "{bad" })).toBe(
      "template_invalid",
    )
  })

  it("builds emby keepalive links and clamps pagination", () => {
    expect(embyKeepaliveHref(15)).toBe("/@manage/emby-keepalive?storage_id=15")
    expect(computePagination(0, 3, 20)).toEqual({
      page: 1,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    })
    expect(computePagination(45, 9, 20)).toEqual({
      page: 3,
      totalPages: 3,
      hasPrev: true,
      hasNext: false,
    })
  })
})
