import { describe, expect, it } from "vitest"
import { NextResponse } from "next/server"
import { AUTH_ACTIVITY_COOKIE_NAME, serializeAuthActivityCookie } from "@/lib/auth-cookie"
import { touchAuthActivityCookie } from "./auth-server"

describe("touchAuthActivityCookie (EMPTRACK-205)", () => {
  const baseNow = Date.UTC(2026, 11, 28, 3, 0, 0)

  it("menggeser lastActivityAt pada sesi aktif dan mempertahankan batas expiresAt", () => {
    const expiresAt = baseNow + 2 * 60 * 60 * 1000
    const rawCookie = serializeAuthActivityCookie({
      lastActivityAt: baseNow - 10 * 60 * 1000,
      expiresAt,
      idleTimeoutMinutes: 60,
    })

    const response = NextResponse.json({ ok: true })
    touchAuthActivityCookie(response, rawCookie, baseNow)

    const updated = response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)
    expect(updated?.value).toBe(`v1:${baseNow}:${expiresAt}:60`)
    expect(updated?.maxAge).toBe(7_200)
  })

  it("mengabaikan cookie kosong, rusak, sesi idle, atau sesi expired", () => {
    const idleCookie = serializeAuthActivityCookie({
      lastActivityAt: baseNow - 61 * 60 * 1000,
      expiresAt: baseNow + 2 * 60 * 60 * 1000,
      idleTimeoutMinutes: 60,
    })
    const expiredCookie = serializeAuthActivityCookie({
      lastActivityAt: baseNow - 5 * 60 * 1000,
      expiresAt: baseNow - 1_000,
      idleTimeoutMinutes: 60,
    })

    for (const rawCookie of [undefined, "", "corrupted", idleCookie, expiredCookie]) {
      const response = NextResponse.json({ ok: true })
      touchAuthActivityCookie(response, rawCookie, baseNow)
      expect(response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)).toBeUndefined()
    }
  })

  it("memakai requestStartedAtMs dan menolak memundurkan timestamp akibat clock skew atau request lambat", () => {
    const expiresAt = baseNow + 2 * 60 * 60 * 1000
    const lastActivityAt = baseNow - 10 * 60 * 1000
    const rawCookie = serializeAuthActivityCookie({
      lastActivityAt,
      expiresAt,
      idleTimeoutMinutes: 60,
    })

    // Request dimulai 5 detik sebelum selesai: gunakan timestamp saat request dimulai.
    const startedAt = baseNow - 5_000
    const slowRes = NextResponse.json({ ok: true })
    touchAuthActivityCookie(slowRes, rawCookie, baseNow, startedAt)
    expect(slowRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.value).toBe(
      `v1:${startedAt}:${expiresAt}:60`,
    )

    // Request lama yang dimulai sebelum aktivitas terbaru tidak boleh memundurkan lastActivityAt.
    const staleStartRes = NextResponse.json({ ok: true })
    touchAuthActivityCookie(staleStartRes, rawCookie, baseNow, lastActivityAt - 1_000)
    expect(staleStartRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)).toBeUndefined()

    // Clock skew (nowMs < lastActivityAt) juga tidak boleh memundurkan lastActivityAt.
    const skewRes = NextResponse.json({ ok: true })
    touchAuthActivityCookie(skewRes, rawCookie, lastActivityAt - 1_000)
    expect(skewRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)).toBeUndefined()
  })
})
