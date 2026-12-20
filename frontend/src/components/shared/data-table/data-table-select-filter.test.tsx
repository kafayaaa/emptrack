import React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { DataTableSelectFilter } from "./data-table-select-filter"

describe("DataTableSelectFilter component", () => {
  const dummyOptions = [
    { value: "opt1", label: "Option 1" },
    { value: "opt2", label: "Option 2" },
  ]

  it("renders trigger with title and placeholder", () => {
    const html = renderWithIntl(
      <DataTableSelectFilter
        title="Department"
        options={dummyOptions}
        value=""
        onValueChange={vi.fn()}
      />,
    )
    expect(html).toContain("Department:")
    expect(html).toContain("Semua Department")
  })

  it("renders with custom allLabel", () => {
    const html = renderWithIntl(
      <DataTableSelectFilter
        title="Status"
        allLabel="Seluruh Status"
        options={dummyOptions}
        value=""
        onValueChange={vi.fn()}
      />,
    )
    expect(html).toContain("Seluruh Status")
  })

  it("renders string-based options", () => {
    const html = renderWithIntl(
      <DataTableSelectFilter
        title="Role"
        options={["Admin", "User"]}
        value="Admin"
        onValueChange={vi.fn()}
      />,
    )
    expect(html).toContain("Role:")
  })

  it("includes selected value context in aria-label for accessibility", () => {
    const defaultHtml = renderWithIntl(
      <DataTableSelectFilter
        title="Department"
        options={dummyOptions}
        value=""
        onValueChange={vi.fn()}
      />,
    )
    expect(defaultHtml).toContain(
      'aria-label="Filter berdasarkan Department, nilai terpilih: Semua Department"',
    )

    const selectedHtml = renderWithIntl(
      <DataTableSelectFilter
        title="Department"
        options={dummyOptions}
        value="opt2"
        onValueChange={vi.fn()}
      />,
    )
    expect(selectedHtml).toContain(
      'aria-label="Filter berdasarkan Department, nilai terpilih: Option 2"',
    )

    const customAriaHtml = renderWithIntl(
      <DataTableSelectFilter
        title="Department"
        options={dummyOptions}
        value="opt1"
        ariaLabel="Pilih Departemen Karyawan"
        onValueChange={vi.fn()}
      />,
    )
    expect(customAriaHtml).toContain(
      'aria-label="Pilih Departemen Karyawan, nilai terpilih: Option 1"',
    )
  })
})
