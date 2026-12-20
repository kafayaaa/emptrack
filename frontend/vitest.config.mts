import { defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    env: {
      NEXT_PUBLIC_API_URL: "http://localhost:4000",
      BACKEND_URL: "http://localhost:4000",
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/test/server-only.ts", import.meta.url)),
      "next/dynamic": fileURLToPath(new URL("./src/test/next-dynamic.tsx", import.meta.url)),
      "next-intl/server": fileURLToPath(new URL("./src/test/next-intl-server.ts", import.meta.url)),
    },
  },
})
