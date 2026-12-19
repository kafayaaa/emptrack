import React from "react"
import { describe, it, expect } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ApprovalRequest } from "../types"
import { ApprovalDetailView } from "./approval-detail-view"

const baseApproval: ApprovalRequest = {
  id: "88",
  requesterEmployeeId: "42",
  requestType: "asset_assignment",
  targetId: "101",
  status: "in_progress",
  currentStepOrder: 2,
  payloadSnapshot: {
    requestType: "asset_assignment",
    targetId: "101",
    submittedOnBehalf: true,
    requester: {
      id: "42",
      employeeNumber: "EMP-00042",
      fullName: "Dina Sari",
      department: "Engineering",
      position: "Developer",
      positionLevel: 1,
    },
    target: {
      id: "101",
      assetTag: "AST-00101",
      name: "MacBook Pro 14",
      category: "Laptop",
      model: "M3 Pro",
      serialNumber: "SN-101",
    },
    submittedBy: {
      id: "2",
      name: "Rina Wulandari",
    },
    details: {
      reason: "<script>alert('xss')</script> Laptop lama rusak",
      urgency: "high",
    },
  },
  submittedAt: "2026-12-19T08:00:00.000Z",
  completedAt: null,
  canAct: true,
  canCancel: true,
  canReassign: true,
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
      approvalRequestId: "88",
      stepOrder: 1,
      approverEmployeeId: "10",
      requiredRole: "Manager",
      requiredPositionLevel: 2,
      status: "approved",
      comments: "Disetujui manajer",
      actedAt: "2026-12-19T09:00:00.000Z",
      approverSnapshot: {
        id: "10",
        userId: "10",
        name: "Budi Santoso",
        department: "Engineering",
        position_title: "Engineering Manager",
        level: 3,
      },
      approver: {
        id: "10",
        employeeNumber: "EMP-00010",
        fullName: "Budi Santoso",
        department: "Engineering",
        position: "Engineering Manager",
        positionLevel: 3,
      },
    },
    {
      id: "2",
      approvalRequestId: "88",
      stepOrder: 2,
      approverEmployeeId: null,
      requiredRole: "Inventory Staff",
      requiredPositionLevel: null,
      status: "pending",
      comments: null,
      actedAt: null,
      approverSnapshot: null,
      approver: null,
    },
  ],
}

function renderDetail(approval: ApprovalRequest) {
  const queryClient = new QueryClient()
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <ApprovalDetailView approval={approval} />
    </QueryClientProvider>,
  )
}

describe("ApprovalDetailView (EMPTRACK-196)", () => {
  it("merender snapshot payload, timeline steps, approverSnapshot, dan meng-escape payload XSS", () => {
    const html = renderDetail(baseApproval)

    expect(html).toContain('data-testid="approval-payload-snapshot-card"')
    expect(html).toContain('data-testid="approval-steps-timeline"')
    expect(html).toContain("Diajukan Atas Nama")
    expect(html).toContain("AST-00101")
    expect(html).toContain("MacBook Pro 14")
    expect(html).toContain('data-testid="approver-snapshot-1"')
    expect(html).toContain("Budi Santoso")
    expect(html).toContain("Engineering Manager")
    expect(html).toContain("Disetujui manajer")
    expect(html).toContain("Role Inventory Staff")
    expect(html).not.toContain("<script>alert('xss')</script>")
    expect(html).toContain("&lt;script&gt;alert(&#x27;xss&#x27;)&lt;/script&gt;")
  })

  it("menampilkan tombol Approve/Reject/Reassign/Cancel sesuai flag kemampuan backend", () => {
    const activeHtml = renderDetail(baseApproval)
    expect(activeHtml).toContain('data-testid="approve-request-button"')
    expect(activeHtml).toContain('data-testid="reject-request-button"')
    expect(activeHtml).toContain('data-testid="reassign-approval-button"')
    expect(activeHtml).toContain('data-testid="cancel-approval-button"')

    const readOnlyHtml = renderDetail({
      ...baseApproval,
      status: "approved",
      canAct: false,
      canCancel: false,
      canReassign: false,
    })
    expect(readOnlyHtml).not.toContain('data-testid="approve-request-button"')
    expect(readOnlyHtml).not.toContain('data-testid="reject-request-button"')
    expect(readOnlyHtml).not.toContain('data-testid="reassign-approval-button"')
    expect(readOnlyHtml).not.toContain('data-testid="cancel-approval-button"')
    expect(readOnlyHtml).toContain('data-testid="approval-no-actions-notice"')
  })
})
