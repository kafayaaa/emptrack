import React from "react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND")
})

vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
}))

vi.mock("./benchmark-client", () => ({
  BenchmarkClient: () => <div data-testid="benchmark-client">BenchmarkClient</div>,
}))

import BenchmarkPage from "./page"

describe("BenchmarkPage production gate (EMPTRACK-189)", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    mockNotFound.mockClear()
  })

  it("memanggil notFound() di environment production", () => {
    vi.stubEnv("NODE_ENV", "production")

    expect(() => BenchmarkPage()).toThrow("NEXT_NOT_FOUND")
    expect(mockNotFound).toHaveBeenCalledTimes(1)
  })

  it("merender BenchmarkClient di environment non-production", () => {
    vi.stubEnv("NODE_ENV", "development")

    const html = renderToStaticMarkup(<BenchmarkPage />)
    expect(html).toContain("BenchmarkClient")
    expect(mockNotFound).not.toHaveBeenCalled()
  })
})
