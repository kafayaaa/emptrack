import { expect, test } from "@playwright/test"
import {
  DEMO_ACCOUNTS,
  expectAssetByTag,
  expectEmployeeIdByNumber,
  loginViaUi,
  logoutViaApi,
  logoutViaUi,
} from "./helpers/auth"

test.describe("Auth, Idle Timeout & Employee RBAC Self-Only", () => {
  let ownEmployeeId = ""
  let peerEmployeeId = ""
  let peerAssetId = ""

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await loginViaUi(page, DEMO_ACCOUNTS.superAdmin)
    ownEmployeeId = await expectEmployeeIdByNumber(page, "EMP-00002", "Siti Employee")
    peerEmployeeId = await expectEmployeeIdByNumber(page, "EMP-00003", "Andi Peer")
    peerAssetId = (await expectAssetByTag(page, "AST-00003")).id
    await logoutViaApi(page)
    await context.close()
  })

  test.afterEach(async ({ page }) => {
    await logoutViaApi(page)
  })

  test("redirects unauthenticated dashboard access to login and rejects wrong credentials", async ({
    page,
  }) => {
    await page.goto("/dashboard")
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/)

    await page.locator("#login-email").fill(DEMO_ACCOUNTS.employee)
    await page.locator("#login-password").fill("wrong-password-123")
    await page.locator('button[type="submit"]').click()

    await expect(page.getByRole("alert").first()).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test("sets HttpOnly cookies on login, enforces idle timeout via proxy, and supports UI logout", async ({
    page,
  }) => {
    await loginViaUi(page, DEMO_ACCOUNTS.employee)
    await expect(page.getByTestId("dashboard-view")).toBeVisible()

    const cookies = await page.context().cookies()
    const tokenCookie = cookies.find((c) => c.name === "emptrack_auth_token")
    const activityCookie = cookies.find((c) => c.name === "emptrack_auth_activity")

    expect(tokenCookie, "emptrack_auth_token cookie missing").toBeTruthy()
    expect(tokenCookie?.httpOnly).toBe(true)
    expect(tokenCookie?.sameSite).toBe("Lax")
    expect(activityCookie, "emptrack_auth_activity cookie missing").toBeTruthy()
    expect(activityCookie?.httpOnly).toBe(true)

    // Backdate lastActivityAt by 61 minutes (exceeding the default 60-minute idle timeout).
    const origin = new URL(page.url()).origin
    const decodedActivity = decodeURIComponent(activityCookie!.value)
    const parts = decodedActivity.split(":")
    expect(parts[0]).toBe("v1")
    const staleLastActivity = Date.now() - 61 * 60_000
    const staleActivityValue = [
      "v1",
      String(staleLastActivity),
      parts[2] ?? "",
      parts[3] ?? "60",
    ].join(":")

    // Rewrite activity cookie directly while /dashboard is still open so background
    // prefetches/polls exercise the real race-condition guard.
    await page.context().addCookies([
      {
        name: "emptrack_auth_activity",
        value: encodeURIComponent(staleActivityValue),
        url: origin,
        httpOnly: true,
        sameSite: "Lax",
        secure: activityCookie!.secure,
      },
    ])

    await page.goto("/dashboard")
    await expect(page).toHaveURL(/\/login\?reason=idle&redirect=%2Fdashboard/)
    await expect(page.getByTestId("auth-expiry-banner")).toBeVisible()

    const clearedCookies = await page.context().cookies()
    expect(clearedCookies.find((c) => c.name === "emptrack_auth_token")?.value ?? "").toBe("")
    expect(clearedCookies.find((c) => c.name === "emptrack_auth_activity")?.value ?? "").toBe("")

    // Re-authenticate and verify UI logout lands cleanly on /login and clears auth cookies.
    await loginViaUi(page, DEMO_ACCOUNTS.superAdmin)
    await expect(page.getByTestId("dashboard-view")).toBeVisible()
    await logoutViaUi(page)
    await expect(page).toHaveURL(/\/login$/)

    const postLogoutCookies = await page.context().cookies()
    expect(postLogoutCookies.find((c) => c.name === "emptrack_auth_token")?.value ?? "").toBe("")
    expect(postLogoutCookies.find((c) => c.name === "emptrack_auth_activity")?.value ?? "").toBe("")
  })

  test("restricts Employee role to self-only employee profile and blocks admin routes", async ({
    page,
  }) => {
    await loginViaUi(page, DEMO_ACCOUNTS.employee)

    // /employees redirects Employee straight to their own linked profile.
    await page.goto("/employees")
    await expect(page).toHaveURL(new RegExp(`/employees/${ownEmployeeId}$`))
    await expect(page.getByTestId("self-profile-badge")).toBeVisible()

    // BFF list endpoint enforces self-only scoping.
    const listRes = await page.request.get("/api/employees?page=1&pageSize=20")
    expect(listRes.ok()).toBeTruthy()
    const listJson = (await listRes.json()) as { data: Array<{ employeeNumber: string }> }
    expect(listJson.data.map((e) => e.employeeNumber)).toEqual(["EMP-00002"])

    // Visiting another employee profile or asset returns forbidden card.
    await page.goto(`/employees/${peerEmployeeId}`)
    await expect(page.getByTestId("employee-detail-forbidden")).toBeVisible()

    await page.goto(`/assets/${peerAssetId}`)
    await expect(page.getByTestId("asset-detail-forbidden")).toBeVisible()

    // Admin routes are blocked.
    await page.goto("/approvals/chains")
    await expect(page.getByTestId("approval-chains-forbidden")).toBeVisible()

    await page.goto("/users")
    await expect(page.getByTestId("users-forbidden")).toBeVisible()
  })
})
