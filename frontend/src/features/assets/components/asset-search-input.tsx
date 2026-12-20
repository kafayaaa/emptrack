"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { parseAsInteger, parseAsString, useQueryState } from "nuqs"
import { DataTableSearchInput } from "@/components/shared/data-table"

export interface AssetSearchInputProps {
  search?: string
  onSearchChange?: (value: string) => void
  placeholder?: string
  debounceMs?: number
  className?: string
  containerClassName?: string
}

export function AssetSearchInput({
  search: controlledSearch,
  onSearchChange,
  placeholder,
  debounceMs = 300,
  className,
  containerClassName,
}: AssetSearchInputProps) {
  const t = useTranslations("assets")
  const [urlSearch, setUrlSearch] = useQueryState(
    "search",
    parseAsString.withDefault("").withOptions({
      shallow: true,
      clearOnDefault: true,
      history: "replace",
    }),
  )

  const [, setUrlPage] = useQueryState(
    "page",
    parseAsInteger.withDefault(1).withOptions({
      shallow: true,
      clearOnDefault: true,
      history: "replace",
    }),
  )

  const currentSearch = controlledSearch ?? urlSearch

  const handleDebouncedChange = React.useCallback(
    (value: string) => {
      const sanitized = value.trim()
      if (onSearchChange) {
        onSearchChange(sanitized)
      } else {
        void setUrlSearch(sanitized)
        void setUrlPage(1)
      }
    },
    [onSearchChange, setUrlSearch, setUrlPage],
  )

  return (
    <DataTableSearchInput
      value={currentSearch}
      onDebouncedChange={handleDebouncedChange}
      placeholder={placeholder ?? t("searchPlaceholder")}
      debounceMs={debounceMs}
      ariaLabel={t("searchAria")}
      className={className}
      containerClassName={containerClassName}
    />
  )
}
