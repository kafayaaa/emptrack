import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { LoginForm } from "./login-form"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}))

describe("LoginForm auth expiry banner (EMPTRACK-188)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  function renderForm(props?: React.ComponentProps<typeof LoginForm>) {
    const queryClient = new QueryClient()
    return renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <LoginForm {...props} />
      </QueryClientProvider>,
    )
  }

  it("tidak menampilkan banner peringatan saat reason tidak diberikan", () => {
    const html = renderForm()
    expect(html).not.toContain('data-testid="auth-expiry-banner"')
  })

  it("menampilkan banner peringatan informatif untuk reason=expired, idle, dan inactive", () => {
    const expiredHtml = renderForm({ reason: "expired" })
    expect(expiredHtml).toContain('data-testid="auth-expiry-banner"')
    expect(expiredHtml).toContain("Sesi Anda telah berakhir.")

    const idleHtml = renderForm({ reason: "idle" })
    expect(idleHtml).toContain('data-testid="auth-expiry-banner"')
    expect(idleHtml).toContain("idle timeout")

    const inactiveHtml = renderForm({ reason: "inactive" })
    expect(inactiveHtml).toContain('data-testid="auth-expiry-banner"')
    expect(inactiveHtml).toContain("tidak aktif")
  })
})
