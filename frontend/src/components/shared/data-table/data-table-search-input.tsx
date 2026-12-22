"use client"

import * as React from "react"
import { Search, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useDebounce } from "@/hooks"

export interface DataTableSearchInputProps extends Omit<
  React.ComponentProps<"input">,
  "onChange" | "value"
> {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  onDebouncedChange?: (value: string) => void
  debounceMs?: number
  placeholder?: string
  ariaLabel?: string
  containerClassName?: string
}

/**
 * Reusable search input component with debounce, instant clear button,
 * and keyboard navigation support (Escape to clear).
 */
export function DataTableSearchInput({
  value,
  defaultValue = "",
  onChange,
  onDebouncedChange,
  debounceMs = 300,
  placeholder,
  ariaLabel,
  containerClassName,
  className,
  onKeyDown,
  ...inputProps
}: DataTableSearchInputProps) {
  const t = useTranslations("common")
  const resolvedPlaceholder = placeholder ?? t("searchPlaceholder")
  const resolvedAriaLabel = ariaLabel ?? t("searchAria")

  const [prevControlledValue, setPrevControlledValue] = React.useState(value)
  const [localValue, setLocalValue] = React.useState<string>(value ?? defaultValue)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const lastEmittedRef = React.useRef<string>(value ?? defaultValue)

  if (value !== undefined && value !== prevControlledValue) {
    setPrevControlledValue(value)
    setLocalValue(value)
  }

  const debouncedValue = useDebounce(localValue, debounceMs)

  React.useEffect(() => {
    if (debouncedValue === lastEmittedRef.current) {
      return
    }
    lastEmittedRef.current = debouncedValue
    onDebouncedChange?.(debouncedValue)
  }, [debouncedValue, onDebouncedChange])

  const handleInputChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextValue = e.target.value
      setLocalValue(nextValue)
      onChange?.(nextValue)
    },
    [onChange],
  )

  const handleClear = React.useCallback(() => {
    setLocalValue("")
    lastEmittedRef.current = ""
    onChange?.("")
    onDebouncedChange?.("")
    inputRef.current?.focus()
  }, [onChange, onDebouncedChange])

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape" && localValue) {
        e.preventDefault()
        handleClear()
      }
      onKeyDown?.(e)
    },
    [localValue, handleClear, onKeyDown],
  )

  return (
    <div
      role="search"
      className={cn("group relative flex w-full max-w-sm items-center", containerClassName)}
    >
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 size-4 text-muted-foreground transition-colors duration-150 select-none group-focus-within:text-foreground"
      />
      <Input
        ref={inputRef}
        type="text"
        value={localValue}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        placeholder={resolvedPlaceholder}
        aria-label={resolvedAriaLabel}
        className={cn(
          "h-9 pr-9 pl-9 text-sm transition-all duration-150 placeholder:text-muted-foreground/70",
          className,
        )}
        {...inputProps}
      />
      {localValue ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClear}
          aria-label={t("clearSearch")}
          title={t("clearSearchTitle")}
          className="absolute right-2 animate-in text-muted-foreground transition-all duration-150 fade-in-0 zoom-in-75 hover:text-foreground motion-reduce:animate-none"
        >
          <X className="size-3.5" />
        </Button>
      ) : null}
    </div>
  )
}
