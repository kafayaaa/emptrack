import { describe, it, expect } from "vitest"
import {
  approvalActionSchema,
  approvalChainFormSchema,
  reorderApprovalChainsSchema,
  submitApprovalRequestSchema,
} from "./approval.schema"

describe("approval schemas (EMPTRACK-196)", () => {
  it("mewajibkan targetId untuk asset_assignment dan asset_return", () => {
    expect(
      submitApprovalRequestSchema.safeParse({
        requestType: "asset_assignment",
        reason: "Need laptop",
      }).success,
    ).toBe(false)

    expect(
      submitApprovalRequestSchema.safeParse({
        requestType: "asset_return",
        targetId: "101",
      }).success,
    ).toBe(true)

    expect(
      submitApprovalRequestSchema.safeParse({
        requestType: "leave",
        payload: { leaveType: "annual", startDate: "2026-12-20", endDate: "2026-12-22" },
        reason: "Family vacation",
      }).success,
    ).toBe(true)
  })

  it("menolak forbidden key dan kedalaman berlebih pada payload", () => {
    const withForbidden = submitApprovalRequestSchema.safeParse({
      requestType: "leave",
      payload: JSON.parse('{"__proto__":{"polluted":true}}'),
    })
    expect(withForbidden.success).toBe(false)

    const tooDeep = submitApprovalRequestSchema.safeParse({
      requestType: "leave",
      payload: { level1: { level2: { level3: "bad" } } },
    })
    expect(tooDeep.success).toBe(false)
  })

  it("mewajibkan catatan saat action reject dan mengizinkan null saat approve", () => {
    expect(approvalActionSchema.safeParse({ action: "approve", comments: "" }).success).toBe(true)
    expect(approvalActionSchema.safeParse({ action: "reject", comments: "   " }).success).toBe(
      false,
    )
    expect(
      approvalActionSchema.safeParse({ action: "reject", comments: "Budget exceeded" }).success,
    ).toBe(true)
  })

  it("mewajibkan minimal requiredRole atau requiredPositionLevel pada approval chain", () => {
    expect(
      approvalChainFormSchema.safeParse({
        name: "Invalid Step",
        requestType: "leave",
      }).success,
    ).toBe(false)

    expect(
      approvalChainFormSchema.safeParse({
        name: "HR Review",
        requestType: "leave",
        requiredRole: "HR Staff",
      }).success,
    ).toBe(true)

    expect(
      approvalChainFormSchema.safeParse({
        name: "Senior Lead",
        requestType: "leave",
        requiredPositionLevel: 2,
      }).success,
    ).toBe(true)
  })

  it("menolak orderedIds kosong atau duplikat pada reorderApprovalChainsSchema", () => {
    expect(
      reorderApprovalChainsSchema.safeParse({ requestType: "leave", orderedIds: [] }).success,
    ).toBe(false)
    expect(
      reorderApprovalChainsSchema.safeParse({ requestType: "leave", orderedIds: [1, 1] }).success,
    ).toBe(false)
    expect(
      reorderApprovalChainsSchema.safeParse({ requestType: "leave", orderedIds: ["2", 1] }).success,
    ).toBe(true)
  })
})
