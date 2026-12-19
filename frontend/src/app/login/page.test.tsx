import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import LoginPage from "./page"

vi.mock("@/features/auth", () => ({
  LoginForm: ({ redirectPath, reason }: { redirectPath?: string; reason?: string }) => (
    <div data-testid="mock-login-form">
      redirect={redirectPath} reason={reason ?? "none"}
    </div>
  ),
}))

describe("LoginPage (EMPTRACK-188)", () => {
  it("meneruskan redirect aman dan reason valid ke LoginForm", async () => {
    const jsx = await LoginPage({
      searchParams: Promise.resolve({ redirect: "/employees/42", reason: "idle" }),
    })
    const html = renderToStaticMarkup(jsx)

    expect(html).toContain("redirect=/employees/42")
    expect(html).toContain("reason=idle")
  })

  it("mengabaikan reason tidak valid dan menormalisasi redirect berbahaya", async () => {
    const jsx = await LoginPage({
      searchParams: Promise.resolve({ redirect: "//evil.com", reason: "arbitrary" }),
    })
    const html = renderToStaticMarkup(jsx)

    expect(html).toContain("redirect=/dashboard")
    expect(html).toContain("reason=none")
  })
})
