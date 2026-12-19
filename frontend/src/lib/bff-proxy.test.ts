import { describe, it, expect, beforeEach } from "vitest"
import { NextRequest } from "next/server"
import {
  MAX_BFF_JSON_BODY_BYTES,
  assertSameOrigin,
  enforceBffRateLimit,
  getTrustedClientIp,
  readJsonBodyWithLimit,
} from "./bff-proxy"
import { resetRateLimitStore } from "./rate-limit"

describe("bff-proxy security guards (EMPTRACK-189)", () => {
  beforeEach(() => {
    resetRateLimitStore()
  })

  describe("assertSameOrigin", () => {
    it("mengizinkan request same-origin dan request tanpa header browser cross-site", () => {
      const sameOrigin = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        headers: { Origin: "http://localhost:3000" },
      })
      expect(assertSameOrigin(sameOrigin)).toBeNull()

      const sameReferer = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        headers: { Referer: "http://localhost:3000/assets" },
      })
      expect(assertSameOrigin(sameReferer)).toBeNull()

      const noHeaders = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
      })
      expect(assertSameOrigin(noHeaders)).toBeNull()

      const secFetchSame = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        headers: { "Sec-Fetch-Site": "same-origin" },
      })
      expect(assertSameOrigin(secFetchSame)).toBeNull()
    })

    it("menolak Origin berbeda, Origin null, Origin rusak, Sec-Fetch-Site cross-site, dan Referer berbeda", async () => {
      const cases = [
        new NextRequest("http://localhost:3000/api/assets", {
          method: "POST",
          headers: { Origin: "https://evil.example" },
        }),
        new NextRequest("http://localhost:3000/api/assets", {
          method: "POST",
          headers: { Origin: "null" },
        }),
        new NextRequest("http://localhost:3000/api/assets", {
          method: "POST",
          headers: { Origin: "not-a-valid-url" },
        }),
        new NextRequest("http://localhost:3000/api/assets", {
          method: "POST",
          headers: { "Sec-Fetch-Site": "cross-site" },
        }),
        new NextRequest("http://localhost:3000/api/assets", {
          method: "POST",
          headers: { Referer: "https://evil.example/form" },
        }),
      ]

      for (const req of cases) {
        const res = assertSameOrigin(req)
        expect(res).not.toBeNull()
        expect(res?.status).toBe(403)
        expect((await res?.json()).error.code).toBe("CSRF_FORBIDDEN")
      }
    })
  })

  describe("readJsonBodyWithLimit", () => {
    it("menerima JSON valid di bawah atau tepat pada batas 64KB", async () => {
      const okReq = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: JSON.stringify({ name: "Laptop" }),
      })
      const okResult = await readJsonBodyWithLimit(okReq)
      expect("data" in okResult && okResult.data).toEqual({ name: "Laptop" })

      const exactPayload = JSON.stringify({
        pad: "a".repeat(MAX_BFF_JSON_BODY_BYTES - '{"pad":""}'.length),
      })
      const exactReq = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: exactPayload,
      })
      const exactResult = await readJsonBodyWithLimit(exactReq)
      expect("data" in exactResult).toBe(true)
    })

    it("menolak payload melebihi batas via Content-Length maupun streaming tanpa Content-Length", async () => {
      const headerSpoofReq = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        headers: { "Content-Length": String(MAX_BFF_JSON_BODY_BYTES + 1) },
        body: JSON.stringify({ ok: true }),
      })
      const headerRes = await readJsonBodyWithLimit(headerSpoofReq)
      expect("response" in headerRes).toBe(true)
      if ("response" in headerRes) {
        expect(headerRes.response.status).toBe(413)
        expect((await headerRes.response.json()).error.code).toBe("PAYLOAD_TOO_LARGE")
      }

      const oversized = JSON.stringify({ pad: "x".repeat(MAX_BFF_JSON_BODY_BYTES + 10) })
      const streamReq = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: oversized,
      })
      const streamRes = await readJsonBodyWithLimit(streamReq)
      expect("response" in streamRes).toBe(true)
      if ("response" in streamRes) {
        expect(streamRes.response.status).toBe(413)
        expect((await streamRes.response.json()).error.code).toBe("PAYLOAD_TOO_LARGE")
      }
    })

    it("mengembalikan 400 INVALID_JSON untuk body rusak", async () => {
      const req = new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: "{broken",
      })
      const result = await readJsonBodyWithLimit(req)
      expect("response" in result).toBe(true)
      if ("response" in result) {
        expect(result.response.status).toBe(400)
        expect((await result.response.json()).error.code).toBe("INVALID_JSON")
      }
    })
  })

  describe("getTrustedClientIp", () => {
    it("memvalidasi X-Real-IP, memilih IP valid terakhir di X-Forwarded-For, dan menolak spoofing invalid", () => {
      expect(
        getTrustedClientIp(
          new NextRequest("http://localhost:3000/api/auth/login", {
            headers: { "X-Real-IP": "198.51.100.7" },
          }),
        ),
      ).toBe("198.51.100.7")

      expect(
        getTrustedClientIp(
          new NextRequest("http://localhost:3000/api/auth/login", {
            headers: { "X-Forwarded-For": "spoofed, 10.0.0.1, 203.0.113.99" },
          }),
        ),
      ).toBe("203.0.113.99")

      expect(
        getTrustedClientIp(
          new NextRequest("http://localhost:3000/api/auth/login", {
            headers: { "X-Forwarded-For": "not-an-ip, <script>" },
          }),
        ),
      ).toBeNull()

      expect(getTrustedClientIp(new NextRequest("http://localhost:3000/api/auth/login"))).toBeNull()
    })
  })

  describe("enforceBffRateLimit", () => {
    it("mengisolasi limit berdasarkan IP dan keySuffix serta mengembalikan Retry-After saat 429", async () => {
      const reqA = new NextRequest("http://localhost:3000/api/auth/login", {
        headers: { "X-Real-IP": "203.0.113.1" },
      })
      const reqB = new NextRequest("http://localhost:3000/api/auth/login", {
        headers: { "X-Real-IP": "203.0.113.2" },
      })

      expect(
        enforceBffRateLimit(reqA, "test", { limit: 2, windowMs: 60_000, nowMs: 1_000 }),
      ).toBeNull()
      expect(
        enforceBffRateLimit(reqA, "test", { limit: 2, windowMs: 60_000, nowMs: 2_000 }),
      ).toBeNull()

      const blocked = enforceBffRateLimit(reqA, "test", {
        limit: 2,
        windowMs: 60_000,
        nowMs: 3_000,
      })
      expect(blocked?.status).toBe(429)
      expect(blocked?.headers.get("Retry-After")).toBe("58")

      // IP berbeda tetap diizinkan
      expect(
        enforceBffRateLimit(reqB, "test", { limit: 2, windowMs: 60_000, nowMs: 3_000 }),
      ).toBeNull()

      // Setelah window habis kembali diizinkan
      expect(
        enforceBffRateLimit(reqA, "test", { limit: 2, windowMs: 60_000, nowMs: 62_000 }),
      ).toBeNull()
    })
  })
})
