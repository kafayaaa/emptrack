import { expect, type Page } from "@playwright/test"

export const DEMO_PASSWORD = "password"

export const DEMO_ACCOUNTS = {
  superAdmin: "superadmin@emptrack.test",
  hr: "hr@emptrack.test",
  inventory: "inventory@emptrack.test",
  manager: "manager@emptrack.test",
  employee: "employee@emptrack.test",
} as const

export async function loginViaUi(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto("/login")
  await page.locator("#login-email").fill(email)
  await page.locator("#login-password").fill(password)
  await page.locator('button[type="submit"]').click()
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15_000 })
}

export async function logoutViaApi(page: Page) {
  await page.request.post("/api/auth/logout").catch(() => undefined)
  await page.context().clearCookies()
}

export async function logoutViaUi(page: Page) {
  await page.getByTestId("nav-user-initials").click()
  await page.getByRole("menuitem", { name: /keluar|log\s*out|sign out/i }).click()
  await page.waitForURL((url) => url.pathname === "/login", { timeout: 15_000 })
}

export async function getAuthOrigin(page: Page): Promise<string> {
  const url = page.url()
  if (url.startsWith("http")) {
    return new URL(url).origin
  }
  return process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"
}

export async function expectEmployeeIdByNumber(
  page: Page,
  employeeNumber: string,
  fullName?: string,
): Promise<string> {
  // Backend filter[search] matches employees.full_name (pg_trgm index), not employee_number.
  const searchQuery = fullName ? `&search=${encodeURIComponent(fullName)}` : ""
  const res = await page.request.get(`/api/employees?page=1&pageSize=100${searchQuery}`)
  expect(res.ok(), `Failed to look up employee ${employeeNumber}: ${res.status()}`).toBeTruthy()
  const json = (await res.json()) as { data: Array<{ id: string; employeeNumber: string }> }
  const match = json.data.find((item) => item.employeeNumber === employeeNumber)
  expect(match, `Seeded employee ${employeeNumber} not found`).toBeTruthy()
  return match!.id
}

export async function expectAssetByTag(
  page: Page,
  assetTag: string,
): Promise<{ id: string; status: string; assetTag: string; assignedToId: string | null }> {
  const res = await page.request.get(
    `/api/assets?page=1&pageSize=10&search=${encodeURIComponent(assetTag)}`,
  )
  expect(res.ok(), `Failed to look up asset ${assetTag}: ${res.status()}`).toBeTruthy()
  const json = (await res.json()) as {
    data: Array<{ id: string; status: string; assetTag: string; assignedToId: string | null }>
  }
  const match = json.data.find((item) => item.assetTag === assetTag)
  expect(match, `Seeded asset ${assetTag} not found`).toBeTruthy()
  return match!
}
