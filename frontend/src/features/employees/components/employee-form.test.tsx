import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { EmployeeForm, resolveEmailUniquenessState } from "./employee-form"
import type { Employee } from "../types"

vi.mock("../api/employees.api", () => ({
  checkEmployeeEmailUnique: vi.fn().mockResolvedValue(true),
}))

describe("EmployeeForm component", () => {
  const dummyEmployee: Employee = {
    id: "emp-1",
    employeeNumber: "EMP-00042",
    fullName: "Siti Rahma",
    email: "siti.rahma@perusahaan.com",
    phone: "+62 811-2233-4455",
    department: "Engineering",
    position: "Frontend Developer",
    status: "active",
    hireDate: "2023-05-10",
    isManager: true,
    managerId: null,
    projectId: "5",
  }

  it("renders all form fields, labels, and placeholders in Create mode", () => {
    const handleSubmit = vi.fn()
    const html = renderToStaticMarkup(<EmployeeForm onSubmit={handleSubmit} />)

    // Sections
    expect(html).toContain("Informasi Pribadi &amp; Kontak")
    expect(html).toContain("Pekerjaan &amp; Penempatan")
    expect(html).toContain("Struktur Organisasi")

    // Labels
    expect(html).toContain("Nomor Pegawai")
    expect(html).toContain("Nama Lengkap")
    expect(html).toContain("Email Perusahaan")
    expect(html).toContain("Nomor Telepon")
    expect(html).toContain("Departemen")
    expect(html).toContain("Posisi / Jabatan")
    expect(html).toContain("Status Karyawan")
    expect(html).toContain("Tanggal Mulai Kerja")
    expect(html).toContain("ID Proyek")
    expect(html).toContain("Tingkat Manajer")
    expect(html).toContain("ID Manajer (Opsional)")

    // Button label
    expect(html).toContain("Tambah Karyawan")
  })

  it("pre-fills form inputs with initialData in Edit mode", () => {
    const handleSubmit = vi.fn()
    const html = renderToStaticMarkup(
      <EmployeeForm initialData={dummyEmployee} onSubmit={handleSubmit} />,
    )

    expect(html).toContain('value="EMP-00042"')
    expect(html).toContain('value="Siti Rahma"')
    expect(html).toContain('value="siti.rahma@perusahaan.com"')
    expect(html).toContain('value="+62 811-2233-4455"')
    expect(html).toContain('value="2023-05-10"')
    expect(html).toContain('value="5"')
    expect(html).toContain("Simpan Perubahan")
  })

  it("renders Cancel button when onCancel callback is provided", () => {
    const handleCancel = vi.fn()
    const html = renderToStaticMarkup(<EmployeeForm onSubmit={vi.fn()} onCancel={handleCancel} />)

    expect(html).toContain("Batal")
  })

  it("renders loading spinner and disabled state when isSubmitting is true", () => {
    const html = renderToStaticMarkup(<EmployeeForm onSubmit={vi.fn()} isSubmitting={true} />)

    expect(html).toContain("Menyimpan...")
    expect(html).toContain("disabled")
  })

  it("renders form element with noValidate attribute", () => {
    const html = renderToStaticMarkup(<EmployeeForm onSubmit={vi.fn()} />)
    expect(html).toContain("<form")
    expect(html.toLowerCase()).toContain("novalidate")
  })

  it("renders specific positions when department is pre-selected in initialData", () => {
    const html = renderToStaticMarkup(
      <EmployeeForm
        initialData={{ ...dummyEmployee, department: "Finance", position: "Accountant" }}
        onSubmit={vi.fn()}
      />,
    )
    expect(html).toContain("Accountant")
  })

  it("renders email input with proper attributes", () => {
    const html = renderToStaticMarkup(<EmployeeForm onSubmit={vi.fn()} />)
    expect(html).toContain('name="email"')
    expect(html).toContain('type="email"')
  })

  it("prevents stale or out-of-order check-email results from leaking to a different email", () => {
    // Email lama sudah dicek tidak unik, user mengetik email baru sebelum debounce selesai
    const staleTaken = resolveEmailUniquenessState({
      currentEmail: "baru@perusahaan.com",
      debouncedEmail: "lama@perusahaan.com",
      checkingEmail: "lama@perusahaan.com",
      checkResult: { email: "lama@perusahaan.com", isUnique: false },
    })
    expect(staleTaken.isEmailUnique).toBeNull()
    expect(staleTaken.isCheckingEmail).toBe(false)

    // Email lama tersedia, user mengubah input menjadi email baru yang belum dicek
    const staleAvailable = resolveEmailUniquenessState({
      currentEmail: "duplikat@perusahaan.com",
      debouncedEmail: "duplikat@perusahaan.com",
      checkingEmail: "duplikat@perusahaan.com",
      checkResult: { email: "lama@perusahaan.com", isUnique: true },
    })
    expect(staleAvailable.isEmailUnique).toBeNull()
    expect(staleAvailable.isCheckingEmail).toBe(true)

    // Saat hasil cocok dengan input aktif saat ini, nilai akurat dikembalikan
    const matchedTaken = resolveEmailUniquenessState({
      currentEmail: "DUP@perusahaan.com",
      debouncedEmail: "dup@perusahaan.com",
      checkingEmail: null,
      checkResult: { email: "dup@perusahaan.com", isUnique: false },
    })
    expect(matchedTaken.isEmailUnique).toBe(false)
    expect(matchedTaken.isCheckingEmail).toBe(false)

    // Pada mode edit, email sama dengan initialEmail dianggap unik tanpa cek jaringan
    const sameInitial = resolveEmailUniquenessState({
      currentEmail: "siti.rahma@perusahaan.com",
      initialEmail: "siti.rahma@perusahaan.com",
      debouncedEmail: "siti.rahma@perusahaan.com",
      checkingEmail: "siti.rahma@perusahaan.com",
      checkResult: { email: "other@perusahaan.com", isUnique: false },
    })
    expect(sameInitial.isSameAsInitialEmail).toBe(true)
    expect(sameInitial.isEmailUnique).toBe(true)
    expect(sameInitial.isCheckingEmail).toBe(false)
  })
})
