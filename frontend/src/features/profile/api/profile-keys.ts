import { createQueryKeyFactory } from "@/lib/query-keys"

export const profileKeys = createQueryKeyFactory("profile", {
  me: () => ["profile", "me"] as const,
  sessions: () => ["profile", "sessions"] as const,
})
