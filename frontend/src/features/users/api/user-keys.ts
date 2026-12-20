import { createQueryKeyFactory } from "@/lib/query-keys"
import type { UserListInputQuery } from "../schema/user.schema"

export const userKeys = createQueryKeyFactory<
  "users",
  UserListInputQuery,
  UserListInputQuery,
  string
>("users")
