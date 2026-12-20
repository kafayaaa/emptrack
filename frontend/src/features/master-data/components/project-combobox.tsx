"use client"

import * as React from "react"
import { AsyncCombobox, type AsyncComboboxOption } from "@/components/shared/async-combobox"
import { useDebounce } from "@/hooks/use-debounce"
import { useProject, useProjects } from "../hooks/use-master-data"
import type { Project } from "../schema/master-data.schema"

export interface ProjectComboboxProps {
  value?: string | null
  onValueChange: (value: string | null, project: Project | null) => void
  initialProject?: { id: string; projectCode: string; name: string } | null
  departmentId?: string
  variant?: "field" | "filter"
  filterTitle?: string
  filterAllLabel?: string
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  enabled?: boolean
  "data-testid"?: string
  className?: string
}

const PROJECT_PICKER_PAGE_SIZE = 20

function toOption(project: {
  id: string
  projectCode: string
  name: string
  status?: string
}): AsyncComboboxOption {
  return {
    value: project.id,
    label: `${project.projectCode} — ${project.name}`,
    description: project.status ? `Status: ${project.status}` : undefined,
  }
}

/**
 * Searchable server-side combobox for Projects (scales smoothly across 3,000+ projects).
 */
export function ProjectCombobox({
  value,
  onValueChange,
  initialProject,
  departmentId,
  variant = "field",
  filterTitle = "Proyek",
  filterAllLabel = "Semua Proyek",
  placeholder = "Cari kode atau nama proyek...",
  ariaLabel = "Pilih proyek",
  disabled = false,
  enabled = true,
  "data-testid": testId = "project-combobox",
  className,
}: ProjectComboboxProps) {
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isOpen, setIsOpen] = React.useState(false)
  const [selectedCache, setSelectedCache] = React.useState<AsyncComboboxOption | null>(() =>
    initialProject ? toOption(initialProject) : null,
  )

  const trimmedSearch = searchTerm.trim()
  const debouncedSearch = useDebounce(trimmedSearch, 300)

  const {
    data: projectsData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useProjects(
    {
      page: 1,
      pageSize: PROJECT_PICKER_PAGE_SIZE,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(departmentId ? { departmentId } : {}),
      sortBy: "projectCode",
      sortOrder: "asc",
    },
    { enabled: enabled && isOpen },
  )

  const projects = React.useMemo(() => projectsData?.data ?? [], [projectsData?.data])

  const shouldFetchById = Boolean(
    enabled &&
    value &&
    selectedCache?.value !== value &&
    initialProject?.id !== value &&
    !projects.some((project) => project.id === value),
  )

  const { data: fetchedProject } = useProject(value, shouldFetchById)

  const resolvedSelectedOption = React.useMemo<AsyncComboboxOption | null>(() => {
    if (!value) return null
    if (selectedCache?.value === value) return selectedCache
    if (initialProject?.id === value) return toOption(initialProject)
    const fromList = projects.find((project) => project.id === value)
    if (fromList) return toOption(fromList)
    if (fetchedProject?.id === value) return toOption(fetchedProject)
    return null
  }, [fetchedProject, initialProject, projects, selectedCache, value])

  const options = React.useMemo(() => projects.map(toOption), [projects])

  const handleValueChange = React.useCallback(
    (nextVal: string | null, option: AsyncComboboxOption | null) => {
      setSelectedCache(option)
      const matched = nextVal ? (projects.find((p) => p.id === nextVal) ?? null) : null
      onValueChange(nextVal, matched)
    },
    [onValueChange, projects],
  )

  return (
    <AsyncCombobox
      value={value}
      selectedOption={resolvedSelectedOption}
      options={options}
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      onValueChange={handleValueChange}
      onOpenChange={setIsOpen}
      isLoading={isLoading || isFetching || trimmedSearch !== debouncedSearch}
      isError={isError}
      errorMessage={error?.message ?? "Gagal memuat daftar proyek."}
      onRetry={() => void refetch()}
      totalCount={projectsData?.meta.total}
      placeholder={placeholder}
      emptyText={
        trimmedSearch
          ? `Tidak ada proyek yang cocok dengan "${trimmedSearch}".`
          : "Belum ada data proyek."
      }
      ariaLabel={ariaLabel}
      listboxLabel="Daftar proyek"
      clearAriaLabel="Hapus pilihan proyek"
      disabled={disabled}
      variant={variant}
      filterTitle={filterTitle}
      filterAllLabel={filterAllLabel}
      data-testid={testId}
      className={className}
    />
  )
}
