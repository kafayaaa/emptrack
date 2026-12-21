"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

const NEXT_THEMES_SCRIPT_WARNING = "Encountered a script tag while rendering React component"
let isConsoleErrorPatched = false

// Di React 19, next-themes menginjeksi tag <script> internal untuk mencegah FOUC tema.
// Patch dibatasi satu kali di dev client dan hanya menyaring pesan spesifik dari next-themes.
if (
  typeof window !== "undefined" &&
  process.env.NODE_ENV === "development" &&
  !isConsoleErrorPatched
) {
  isConsoleErrorPatched = true
  const originalError = console.error
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes(NEXT_THEMES_SCRIPT_WARNING)) {
      return
    }
    originalError.apply(console, args)
  }
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>
}
