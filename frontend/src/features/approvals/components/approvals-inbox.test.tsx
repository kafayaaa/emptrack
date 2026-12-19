import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import * as nuqsModule from "nuqs"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import * as hooksModule from "../hooks"
import { ApprovalsInbox } from "./approvals-inbox"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}))

vi.mock("nuqs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("nuqs")>()
  return {
    ...actual,
    useQueryState: vi.fn(),
  }
})

describe("ApprovalsInbox (EMPTRACK-196)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "page")
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })
    vi.spyOn(hooksModule, "useApprovalCounts").mockReturnValue({
      data: { pendingMyApproval: 4, myRequestsPending: 2, allPending: 9 },
    } as unknown as ReturnType<typeof hooksModule.useApprovalCounts>)
    vi.spyOn(hooksModule, "useApprovals").mockReturnValue({
      data: {
        data: [
          {
            id: "77",
            requesterEmployeeId: "42",
            requestType: "asset_assignment",
            targetId: "101",
            status: "pending",
            currentStepOrder: 1,
            payloadSnapshot: {
              submittedOnBehalf: false,
              target: { assetTag: "AST-00101", name: "MacBook Pro 14" },
              details: { reason: "Laptop kerja baru" },
            },
            submittedAt: "2026-12-19T08:00:00.000Z",
            canAct: true,
            canCancel: false,
            canReassign: false,
            requester: {
              id: "42",
              employeeNumber: "EMP-00042",
              fullName: "Dina Sari",
              department: "Engineering",
              position: "Developer",
            },
            steps: [
              {
                id: "1",
                approvalRequestId: "77",
                stepOrder: 1,
                approverEmployeeId: "10",
                status: "pending",
              },
              {
                id: "2",
                approvalRequestId: "77",
                stepOrder: 2,
                approverEmployeeId: null,
                requiredRole: "Inventory Staff",
                status: "pending",
              },
            ],
          },
        ],
        meta: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof hooksModule.useApprovals>)
  })

  function renderInbox(role: (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES]) {
    const queryClient = new QueryClient()
    return renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <AuthProvider user={createTestUser(role)}>
          <ApprovalsInbox />
        </AuthProvider>
      </QueryClientProvider>,
    )
  }

  it("Employee hanya melihat tab My Requests (tanpa Pending My Approval, All Requests, atau Approval Chains)", () => {
    const html = renderInbox(ROLE_NAMES.Employee)
    expect(html).toContain('data-testid="approvals-tab-my-requests"')
    expect(html).not.toContain('data-testid="approvals-tab-pending-my-approval"')
    expect(html).not.toContain('data-testid="approvals-tab-all"')
    expect(html).not.toContain('data-testid="open-approval-chains-link"')
    expect(html).toContain('data-testid="new-approval-request-button"')
  })

  it("Manager melihat Pending My Approval & My Requests, tetapi TIDAK melihat All Requests maupun Approval Chains", () => {
    const html = renderInbox(ROLE_NAMES.Manager)
    expect(html).toContain('data-testid="approvals-tab-pending-my-approval"')
    expect(html).toContain('data-testid="approvals-tab-my-requests"')
    expect(html).not.toContain('data-testid="approvals-tab-all"')
    expect(html).not.toContain('data-testid="open-approval-chains-link"')
  })

  it("HR Staff & Super Admin melihat semua tab dan tautan Approval Chains", () => {
    for (const role of [ROLE_NAMES.HrStaff, ROLE_NAMES.SuperAdmin]) {
      const html = renderInbox(role)
      expect(html).toContain('data-testid="approvals-tab-pending-my-approval"')
      expect(html).toContain('data-testid="approvals-tab-my-requests"')
      expect(html).toContain('data-testid="approvals-tab-all"')
      expect(html).toContain('data-testid="open-approval-chains-link"')
      expect(html).toContain("AST-00101 — MacBook Pro 14")
      expect(html).toContain("Step 1 / 2")
      expect(html).toContain('href="/approvals/77"')
    }
  })
})
