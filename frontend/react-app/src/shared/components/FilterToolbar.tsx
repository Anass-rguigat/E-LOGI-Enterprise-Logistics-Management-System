import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

type FilterOption = { value: string; label: string }

type Props = {
  search?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  children?: ReactNode
  className?: string
  /** Shown when any filter is active */
  onReset?: () => void
  isFiltered?: boolean
}

/** shadcn data-table toolbar: compact search + filter controls. */
export function FilterToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Filter…',
  children,
  className,
  onReset,
  isFiltered,
}: Props) {
  return (
    <div className={cn('flex flex-col gap-2 sm:flex-row sm:items-center', className)}>
      <div className="flex flex-1 flex-wrap items-center gap-2">
        {onSearchChange ? (
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-8 pl-8"
              aria-label={searchPlaceholder}
            />
          </div>
        ) : null}
        {children}
        {isFiltered && onReset ? (
          <Button variant="ghost" size="sm" className="h-8 px-2 lg:px-3" onClick={onReset}>
            Reset
            <X className="ml-1 h-4 w-4" />
          </Button>
        ) : null}
      </div>
    </div>
  )
}

type FilterSelectProps = {
  value: string
  onValueChange: (value: string) => void
  options: readonly FilterOption[]
  placeholder?: string
  /** Radix Select cannot use empty string as value — map "" to this sentinel. */
  allValue?: string
  className?: string
  'aria-label'?: string
}

/** Compact select filter matching shadcn faceted filter height. */
export function FilterSelect({
  value,
  onValueChange,
  options,
  placeholder = 'All',
  allValue = '__all__',
  className,
  'aria-label': ariaLabel,
}: FilterSelectProps) {
  const selectValue = value === '' ? allValue : value

  return (
    <Select
      value={selectValue}
      onValueChange={(next) => onValueChange(next === allValue ? '' : next)}
    >
      <SelectTrigger className={cn('h-8 w-full min-w-[140px] sm:w-[160px]', className)} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value || allValue} value={opt.value === '' ? allValue : opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
