"use client"

import * as React from "react"
import { Check, Loader2, RefreshCw, Search, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useFormatters } from "@/i18n"

export interface AsyncComboboxOption {
  value: string
  label: string
  description?: string
}

export interface AsyncComboboxProps {
  value?: string | null
  selectedOption?: AsyncComboboxOption | null
  options: AsyncComboboxOption[]
  searchValue: string
  onSearchChange: (value: string) => void
  onValueChange: (value: string | null, option: AsyncComboboxOption | null) => void
  onOpenChange?: (open: boolean) => void
  isLoading?: boolean
  isError?: boolean
  errorMessage?: string
  onRetry?: () => void
  totalCount?: number
  placeholder?: string
  emptyText?: string
  ariaLabel?: string
  listboxLabel?: string
  clearAriaLabel?: string
  disabled?: boolean
  variant?: "field" | "filter"
  filterTitle?: string
  filterAllLabel?: string
  "data-testid"?: string
  className?: string
}

/**
 * Reusable accessible async searchable combobox primitive (ARIA combobox + listbox).
 * Supports both form-field mode and compact DataTable filter mode with keyboard navigation.
 */
export function AsyncCombobox({
  value,
  selectedOption,
  options,
  searchValue,
  onSearchChange,
  onValueChange,
  onOpenChange,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  totalCount,
  placeholder,
  emptyText,
  ariaLabel,
  listboxLabel,
  clearAriaLabel,
  disabled = false,
  variant = "field",
  filterTitle,
  filterAllLabel,
  "data-testid": testId,
  className,
}: AsyncComboboxProps) {
  const t = useTranslations("common")
  const { formatNumber } = useFormatters()

  const resolvedPlaceholder = placeholder ?? t("searchPlaceholder")
  const resolvedEmptyText = emptyText ?? t("noResults")
  const resolvedListboxLabel = listboxLabel ?? t("optionsList")
  const resolvedClearAriaLabel = clearAriaLabel ?? t("clearSelection")
  const resolvedFilterAllLabel = filterAllLabel ?? t("all")

  const [isOpen, setIsOpenState] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const listboxId = React.useId()
  const containerRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const setIsOpen = React.useCallback(
    (next: boolean) => {
      setIsOpenState(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  React.useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [isOpen, setIsOpen])

  const clampedActiveIndex = options.length > 0 ? Math.min(activeIndex, options.length - 1) : -1

  const handleSelect = React.useCallback(
    (option: AsyncComboboxOption) => {
      onValueChange(option.value, option)
      onSearchChange("")
      setIsOpen(false)
    },
    [onSearchChange, onValueChange, setIsOpen],
  )

  const handleClear = React.useCallback(() => {
    onValueChange(null, null)
    onSearchChange("")
    setActiveIndex(0)
  }, [onSearchChange, onValueChange])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((prev) => (options.length === 0 ? 0 : (prev + 1) % options.length))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((prev) =>
        options.length === 0 ? 0 : (prev - 1 + options.length) % options.length,
      )
    } else if (event.key === "Enter" && isOpen && clampedActiveIndex >= 0) {
      const target = options[clampedActiveIndex]
      if (target) {
        event.preventDefault()
        handleSelect(target)
      }
    } else if (event.key === "Escape" && isOpen) {
      event.stopPropagation()
      setIsOpen(false)
    }
  }

  const displaySelectedLabel = selectedOption?.label ?? (value ? `#${value}` : "")

  const dropdownContent = (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-popover shadow-md",
        variant === "filter" && "absolute top-full left-0 z-50 mt-1 w-72 sm:w-80",
        variant === "field" && "absolute top-full right-0 left-0 z-50 mt-1",
      )}
    >
      {variant === "filter" && (
        <div className="border-b border-border/60 p-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-label={ariaLabel ?? resolvedPlaceholder}
              aria-activedescendant={
                isOpen && clampedActiveIndex >= 0 && options[clampedActiveIndex]
                  ? `${listboxId}-option-${options[clampedActiveIndex].value}`
                  : undefined
              }
              value={searchValue}
              onChange={(event) => {
                onSearchChange(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleKeyDown}
              placeholder={resolvedPlaceholder}
              className="h-8 pr-7 pl-8 text-xs"
              autoFocus
              data-testid={testId ? `${testId}-search` : undefined}
            />
            {isLoading && (
              <Loader2
                className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      )}

      {isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 p-4 text-center text-xs text-muted-foreground"
        >
          <p className="text-destructive">{errorMessage || t("loadOptionsFailed")}</p>
          {onRetry && (
            <Button type="button" variant="outline" size="xs" className="gap-1" onClick={onRetry}>
              <RefreshCw className="size-3" aria-hidden="true" />
              <span>{t("retry")}</span>
            </Button>
          )}
        </div>
      ) : isLoading && options.length === 0 ? (
        <div className="flex items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          <span>{t("loading")}</span>
        </div>
      ) : options.length === 0 ? (
        <p className="p-4 text-center text-xs text-muted-foreground">{resolvedEmptyText}</p>
      ) : (
        <>
          <ul
            id={listboxId}
            role="listbox"
            aria-label={resolvedListboxLabel}
            className="max-h-56 overflow-y-auto p-1"
            data-testid={testId ? `${testId}-listbox` : undefined}
          >
            {variant === "filter" && value && (
              <li
                role="option"
                aria-selected={false}
                className="mb-0.5 flex cursor-pointer items-center gap-2 rounded-md border-b border-border/50 px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                onMouseDown={(event) => {
                  event.preventDefault()
                  handleClear()
                  setIsOpen(false)
                }}
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>{resolvedFilterAllLabel}</span>
              </li>
            )}
            {options.map((option, index) => {
              const isSelected = value === option.value
              const isHighlighted = index === clampedActiveIndex
              return (
                <li
                  key={option.value}
                  id={`${listboxId}-option-${option.value}`}
                  role="option"
                  aria-selected={isSelected}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs transition-colors",
                    isHighlighted && "bg-muted",
                    isSelected && "bg-primary/10 text-primary",
                  )}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => {
                    event.preventDefault()
                    handleSelect(option)
                  }}
                  data-testid={testId ? `${testId}-option-${option.value}` : undefined}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{option.label}</p>
                    {option.description && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {option.description}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  )}
                </li>
              )
            })}
          </ul>
          {typeof totalCount === "number" && totalCount > options.length && (
            <div className="border-t border-border/60 bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">
              {t("showingOfTotal", {
                shown: formatNumber(options.length),
                total: formatNumber(totalCount),
              })}
            </div>
          )}
        </>
      )}
    </div>
  )

  if (variant === "filter") {
    const selectedText = value ? displaySelectedLabel : resolvedFilterAllLabel
    return (
      <div ref={containerRef} className={cn("relative inline-block", className)}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label={
            ariaLabel
              ? t("filterValueAria", { label: ariaLabel, value: selectedText })
              : `${filterTitle ?? t("filterLabel")}: ${selectedText}`
          }
          data-testid={testId}
          className="inline-flex h-8 max-w-64 items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          {filterTitle && <span className="shrink-0 text-muted-foreground">{filterTitle}:</span>}
          <span className="truncate">{selectedText}</span>
          {value && !disabled ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={resolvedClearAriaLabel}
              className="ml-0.5 rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={(event) => {
                event.stopPropagation()
                handleClear()
              }}
            >
              <X className="size-3" aria-hidden="true" />
            </span>
          ) : null}
        </button>
        {isOpen && dropdownContent}
      </div>
    )
  }

  return (
    <div ref={containerRef} className={cn("relative space-y-2", className)}>
      {value && (
        <div
          data-testid={testId ? `${testId}-selected` : undefined}
          className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs"
        >
          <div className="min-w-0">
            <p className="truncate font-semibold text-foreground">{displaySelectedLabel}</p>
            {selectedOption?.description && (
              <p className="truncate text-[11px] text-muted-foreground">
                {selectedOption.description}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={disabled}
            onClick={() => {
              handleClear()
              setIsOpen(true)
              inputRef.current?.focus()
            }}
            aria-label={resolvedClearAriaLabel}
            data-testid={testId ? `${testId}-clear` : undefined}
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          aria-activedescendant={
            isOpen && clampedActiveIndex >= 0 && options[clampedActiveIndex]
              ? `${listboxId}-option-${options[clampedActiveIndex].value}`
              : undefined
          }
          placeholder={resolvedPlaceholder}
          value={searchValue}
          onChange={(event) => {
            onSearchChange(event.target.value)
            setActiveIndex(0)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          className="pr-8 pl-8"
          data-testid={testId}
        />
        {isLoading && (
          <Loader2
            className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </div>

      {isOpen && dropdownContent}
    </div>
  )
}
