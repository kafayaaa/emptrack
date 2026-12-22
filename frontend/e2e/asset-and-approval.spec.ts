import { expect, test } from "@playwright/test"
import {
  DEMO_ACCOUNTS,
  expectAssetByTag,
  expectEmployeeIdByNumber,
  loginViaUi,
  logoutViaApi,
} from "./helpers/auth"

test.describe("Asset Assign/Return & Multi-Level Approval Workflow", () => {
  let employeeId = ""
  let directAssetId = ""
  let approvalAssetId = ""

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await loginViaUi(page, DEMO_ACCOUNTS.inventory)
    employeeId = await expectEmployeeIdByNumber(page, "EMP-00002", "Siti Employee")

    const directAsset = await expectAssetByTag(page, "AST-00001")
    directAssetId = directAsset.id
    if (directAsset.status === "assigned") {
      const returnRes = await page.request.post(`/api/assets/${directAssetId}/return`, {
        data: { notes: "Reset before E2E run" },
      })
      expect(returnRes.ok(), `Failed to reset AST-00001: ${returnRes.status()}`).toBeTruthy()
    }

    const approvalAsset = await expectAssetByTag(page, "AST-00002")
    approvalAssetId = approvalAsset.id
    if (approvalAsset.status === "assigned") {
      const returnRes = await page.request.post(`/api/assets/${approvalAssetId}/return`, {
        data: { notes: "Reset before E2E run" },
      })
      expect(returnRes.ok(), `Failed to reset AST-00002: ${returnRes.status()}`).toBeTruthy()
    }

    await logoutViaApi(page)
    await context.close()
  })

  test.afterEach(async ({ page }) => {
    await logoutViaApi(page)
  })

  test("assigns and returns an asset with immutable assignment history", async ({ page }) => {
    const assignNote = "E2E direct assignment note"
    const returnNote = "E2E direct return note"

    await loginViaUi(page, DEMO_ACCOUNTS.inventory)
    await page.goto(`/assets/${directAssetId}`)
    await expect(page.getByTestId("asset-detail-view")).toBeVisible()

    // Open Assignment tab and assign AST-00001 to Siti Employee (EMP-00002).
    await page.getByRole("tab", { name: /penugasan|assignment/i }).click()
    await page.getByTestId("asset-assign-button").click()
    await expect(page.getByTestId("asset-assign-dialog")).toBeVisible()

    await page.getByTestId("assignee-search-input").fill("Siti Employee")
    await page.getByTestId(`assignee-option-${employeeId}`).click()
    await page.getByTestId("assign-notes-input").fill(assignNote)
    await page.getByTestId("submit-assign-asset-button").click()

    await expect(page.getByTestId("asset-assign-dialog")).toBeHidden()
    await expect(page.getByTestId("asset-assigned-info")).toContainText("Siti Employee")

    // Verify immutable history records the active assignment.
    await page.getByRole("tab", { name: /riwayat|siklus|lifecycle/i }).click()
    await expect(page.getByTestId("asset-assignment-history")).toContainText(assignNote)

    // Return the asset and verify it becomes available again.
    await page.getByRole("tab", { name: /penugasan|assignment/i }).click()
    await page.getByTestId("asset-return-button").click()
    await expect(page.getByTestId("asset-return-dialog")).toBeVisible()

    await page.getByTestId("return-notes-input").fill(returnNote)
    await page.getByTestId("submit-return-asset-button").click()

    await expect(page.getByTestId("asset-return-dialog")).toBeHidden()
    await expect(page.getByTestId("asset-unassigned-info")).toBeVisible()

    await page.getByRole("tab", { name: /riwayat|siklus|lifecycle/i }).click()
    await expect(page.getByTestId("asset-assignment-history")).toContainText(returnNote)
  })

  test("completes multi-level asset assignment approval and triggers automatic assignment", async ({
    page,
  }) => {
    // 1. HR Staff submits an asset_assignment request on behalf of Siti Employee for AST-00002
    //    (Employee role is RBAC-scoped to only inspect assets already assigned to themselves).
    await loginViaUi(page, DEMO_ACCOUNTS.hr)
    await page.goto("/approvals")
    await expect(page.getByTestId("approvals-inbox")).toBeVisible()

    await page.getByTestId("new-approval-request-button").click()
    await expect(page.getByTestId("approval-request-dialog")).toBeVisible()

    await page.getByTestId("approval-request-type-select").click()
    await page.getByRole("option", { name: /penugasan aset|asset assignment/i }).click()

    await page.getByTestId("approval-requester-search-input").fill("Siti Employee")
    await page
      .getByTestId("approval-request-dialog")
      .getByRole("button", { name: /Siti Employee/i })
      .click()

    await page.getByTestId("approval-asset-search-input").fill("AST-00002")
    await page.getByTestId(`approval-asset-option-${approvalAssetId}`).click()

    await page
      .getByTestId("approval-reason-input")
      .fill("Need secondary monitor for Playwright E2E")

    const createResponsePromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/approvals") && res.request().method() === "POST",
    )
    await page.getByTestId("submit-approval-request-button").click()
    const createResponse = await createResponsePromise
    expect(createResponse.status()).toBe(201)
    const createdApproval = (await createResponse.json()) as { id: string }
    const approvalId = createdApproval.id
    expect(approvalId).toBeTruthy()
    await expect(page.getByTestId("approval-request-dialog")).toBeHidden()

    await logoutViaApi(page)

    // 2. Manager approves Step 1.
    await loginViaUi(page, DEMO_ACCOUNTS.manager)
    await page.goto("/approvals?tab=pending-my-approval")
    await expect(page.getByTestId(`approval-detail-link-${approvalId}`)).toBeVisible()
    await page.getByTestId(`approval-detail-link-${approvalId}`).click()

    await expect(page.getByTestId(`approval-detail-${approvalId}`)).toBeVisible()
    await page.getByTestId("approval-action-comments").fill("Approved at step 1 by Manager (E2E)")
    await page.getByTestId("approve-request-button").click()
    await expect(page.getByTestId("approver-snapshot-1")).toBeVisible()

    await logoutViaApi(page)

    // 3. Inventory Staff approves Step 2, triggering AssignAssetAction side effect.
    await loginViaUi(page, DEMO_ACCOUNTS.inventory)
    await page.goto("/approvals?tab=pending-my-approval")
    await expect(page.getByTestId(`approval-detail-link-${approvalId}`)).toBeVisible()
    await page.getByTestId(`approval-detail-link-${approvalId}`).click()

    await expect(page.getByTestId(`approval-detail-${approvalId}`)).toBeVisible()
    await page
      .getByTestId("approval-action-comments")
      .fill("Fulfilled at step 2 by Inventory Staff (E2E)")
    await page.getByTestId("approve-request-button").click()
    await expect(page.getByTestId("approver-snapshot-2")).toBeVisible()

    // 4. Verify AST-00002 is now assigned to Siti Employee automatically.
    await page.goto(`/assets/${approvalAssetId}`)
    await page.getByRole("tab", { name: /penugasan|assignment/i }).click()
    await expect(page.getByTestId("asset-assigned-info")).toContainText("Siti Employee")

    // Restore AST-00002 to available so repeated local runs stay clean.
    const cleanupRes = await page.request.post(`/api/assets/${approvalAssetId}/return`, {
      data: { notes: "Cleanup after E2E approval test" },
    })
    expect(cleanupRes.ok()).toBeTruthy()
  })
})
