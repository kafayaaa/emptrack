import type { FieldValues, Path, UseFormSetError } from "react-hook-form"
import { ApiError } from "@/lib/api-client"

export interface ApplyServerValidationErrorsOptions<TFieldValues extends FieldValues> {
  /**
   * Daftar field form yang diizinkan untuk menerima error server.
   * Key di luar daftar ini (setelah alias) akan dimasukkan ke `unmappedMessages`.
   */
  allowedFields?: readonly Path<TFieldValues>[]
  /**
   * Pemetaan alias key dari backend ke nama field form (mis. departmentId -> department).
   */
  fieldAliases?: Readonly<Record<string, Path<TFieldValues>>>
  /**
   * Pemetaan fallback error code (terutama 409) ke field form saat `details` tidak tersedia.
   */
  codeFieldMap?: Partial<Record<string, Path<TFieldValues>>>
  /**
   * Fokus otomatis ke field pertama yang error. Default: true.
   */
  shouldFocus?: boolean
}

export interface ApplyServerValidationErrorsResult {
  mappedCount: number
  mappedFields: string[]
  unmappedMessages: string[]
}

function extractFirstMessage(rawValue: unknown): string | null {
  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim()
    return trimmed.length > 0 ? trimmed : null
  }

  if (Array.isArray(rawValue)) {
    for (const item of rawValue) {
      if (typeof item === "string" && item.trim().length > 0) {
        return item.trim()
      }
    }
  }

  return null
}

function extractErrorEnvelope(data: unknown): {
  code?: string
  details?: Record<string, unknown>
} {
  if (typeof data !== "object" || data === null) {
    return {}
  }

  const record = data as Record<string, unknown>

  if (typeof record.error === "object" && record.error !== null) {
    const errObj = record.error as Record<string, unknown>
    return {
      code: typeof errObj.code === "string" ? errObj.code : undefined,
      details:
        typeof errObj.details === "object" &&
        errObj.details !== null &&
        !Array.isArray(errObj.details)
          ? (errObj.details as Record<string, unknown>)
          : undefined,
    }
  }

  if (
    typeof record.errors === "object" &&
    record.errors !== null &&
    !Array.isArray(record.errors)
  ) {
    return {
      code: typeof record.code === "string" ? record.code : undefined,
      details: record.errors as Record<string, unknown>,
    }
  }

  return {
    code: typeof record.code === "string" ? record.code : undefined,
  }
}

/**
 * Memetakan error validasi/konflik dari API (400/409/422) ke field React Hook Form.
 * Mengembalikan ringkasan jumlah field yang berhasil dipetakan dan pesan yang tidak terpetakan
 * agar pemanggil dapat menampilkan toast hanya jika masih ada error umum/tak terpetakan.
 */
export function applyServerValidationErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  options?: ApplyServerValidationErrorsOptions<TFieldValues>,
): ApplyServerValidationErrorsResult {
  if (!(error instanceof ApiError) || ![400, 409, 422].includes(error.status)) {
    return { mappedCount: 0, mappedFields: [], unmappedMessages: [] }
  }

  const allowedFieldSet = options?.allowedFields
    ? new Set<string>(options.allowedFields)
    : undefined
  const fieldAliases = options?.fieldAliases
  const shouldFocus = options?.shouldFocus ?? true

  const { code, details } = extractErrorEnvelope(error.data)
  const mappedFields: string[] = []
  const mappedFieldSet = new Set<string>()
  const unmappedMessages: string[] = []

  if (details) {
    for (const [rawKey, rawValue] of Object.entries(details)) {
      const message = extractFirstMessage(rawValue)
      if (!message) continue

      const mappedKey = fieldAliases?.[rawKey] ?? rawKey
      const isAllowed = !allowedFieldSet || allowedFieldSet.has(mappedKey)

      if (!isAllowed) {
        unmappedMessages.push(message)
        continue
      }

      if (mappedFieldSet.has(mappedKey)) {
        continue
      }

      setError(
        mappedKey as Path<TFieldValues>,
        { type: "server", message },
        { shouldFocus: shouldFocus && mappedFields.length === 0 },
      )
      mappedFieldSet.add(mappedKey)
      mappedFields.push(mappedKey)
    }
  }

  if (mappedFields.length === 0 && error.status === 409 && code && options?.codeFieldMap?.[code]) {
    const targetField = options.codeFieldMap[code]
    if (targetField && (!allowedFieldSet || allowedFieldSet.has(targetField))) {
      setError(targetField, { type: "server", message: error.message }, { shouldFocus })
      mappedFields.push(targetField)
    }
  }

  return {
    mappedCount: mappedFields.length,
    mappedFields,
    unmappedMessages,
  }
}
