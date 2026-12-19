import { describe, it, expect, vi } from "vitest"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import type { UseFormSetError } from "react-hook-form"
import { ApiError } from "@/lib/api-client"
import { applyServerValidationErrors } from "@/lib/form"

const testSchema = z.object({
  fullName: z.string().min(3, "Name must be at least 3 characters"),
  email: z.string().email("Invalid email"),
})

type TestFormValues = z.infer<typeof testSchema>

describe("react-hook-form + zodResolver integration", () => {
  it("resolves valid form data correctly using zodResolver", async () => {
    const resolver = zodResolver(testSchema)
    const validData: TestFormValues = {
      fullName: "Jane Doe",
      email: "jane.doe@emptrack.test",
    }

    const result = await resolver(validData, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
    })

    expect(result.errors).toEqual({})
    expect(result.values).toEqual(validData)
  })

  it("returns validation errors for invalid form data", async () => {
    const resolver = zodResolver(testSchema)
    const invalidData = {
      fullName: "J",
      email: "invalid-email",
    }

    const result = await resolver(invalidData, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
    })

    expect(result.errors.fullName?.message).toBe("Name must be at least 3 characters")
    expect(result.errors.email?.message).toBe("Invalid email")
  })
})

describe("applyServerValidationErrors (EMPTRACK-193)", () => {
  it("maps 422 BFF validation details to RHF fields and focuses only the first error", () => {
    const setError = vi.fn() as unknown as UseFormSetError<{
      email: string
      department: string
      managerId: string | null
    }>

    const error = new ApiError(422, "The given data was invalid.", {
      error: {
        code: "VALIDATION_ERROR",
        message: "The given data was invalid.",
        details: {
          email: ["Email sudah digunakan."],
          departmentId: ["Departemen tidak valid."],
          unknownServerField: ["Pesan tak terpetakan."],
        },
      },
    })

    const result = applyServerValidationErrors(error, setError, {
      allowedFields: ["email", "department", "managerId"],
      fieldAliases: { departmentId: "department" },
    })

    expect(result).toEqual({
      mappedCount: 2,
      mappedFields: ["email", "department"],
      unmappedMessages: ["Pesan tak terpetakan."],
    })
    expect(setError).toHaveBeenNthCalledWith(
      1,
      "email",
      { type: "server", message: "Email sudah digunakan." },
      { shouldFocus: true },
    )
    expect(setError).toHaveBeenNthCalledWith(
      2,
      "department",
      { type: "server", message: "Departemen tidak valid." },
      { shouldFocus: false },
    )
  })

  it("maps 409 error via codeFieldMap when details are absent", () => {
    const setError = vi.fn() as unknown as UseFormSetError<{ email: string }>
    const error = new ApiError(409, "Email perusahaan sudah digunakan.", {
      error: {
        code: "EMAIL_ALREADY_EXISTS",
        message: "Email perusahaan sudah digunakan.",
      },
    })

    const result = applyServerValidationErrors(error, setError, {
      allowedFields: ["email"],
      codeFieldMap: { EMAIL_ALREADY_EXISTS: "email" },
    })

    expect(result.mappedCount).toBe(1)
    expect(setError).toHaveBeenCalledWith(
      "email",
      { type: "server", message: "Email perusahaan sudah digunakan." },
      { shouldFocus: true },
    )
  })

  it("supports direct Laravel errors payload and ignores 403/504 errors", () => {
    const setError = vi.fn() as unknown as UseFormSetError<{ serialNumber: string }>

    const laravel422 = new ApiError(422, "Validation failed", {
      errors: {
        serialNumber: ["The serial number has already been taken."],
      },
    })
    const res422 = applyServerValidationErrors(laravel422, setError, {
      allowedFields: ["serialNumber"],
    })
    expect(res422.mappedCount).toBe(1)

    const err403 = new ApiError(403, "Forbidden")
    const err504 = new ApiError(504, "Gateway Timeout")
    expect(applyServerValidationErrors(err403, setError).mappedCount).toBe(0)
    expect(applyServerValidationErrors(err504, setError).mappedCount).toBe(0)
    expect(applyServerValidationErrors(new Error("Boom"), setError).mappedCount).toBe(0)
  })
})
