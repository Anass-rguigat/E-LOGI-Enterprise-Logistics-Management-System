import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

const DEFAULT_PAGE_SIZES = [10, 20, 25, 30, 50] as const

type Props = {
  /** 1-based page index */
  page: number
  totalPages: number
  totalItems?: number | null
  pageSize?: number
  pageSizeOptions?: readonly number[]
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
  className?: string
  /** Optional selected-rows summary (shadcn data-table left text). */
  selectionLabel?: string
}

/** shadcn DataTablePagination-style controls for server or client paging. */
export function Pagination({
  page,
  totalPages,
  totalItems = null,
  pageSize = 20,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  onPageChange,
  onPageSizeChange,
  className,
  selectionLabel,
}: Props) {
  const safeTotal = Math.max(totalPages || 1, 1)
  const safePage = Math.min(Math.max(page, 1), safeTotal)
  const canPrev = safePage > 1
  const canNext = safePage < safeTotal

  const rangeLabel =
    totalItems == null
      ? null
      : totalItems === 0
        ? '0 row(s)'
        : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, totalItems)} of ${totalItems} row(s)`

  return (
    <div
      className={cn(
        'flex flex-col gap-4 px-2 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
      role="navigation"
      aria-label="Pagination"
    >
      <div className="flex-1 text-sm text-muted-foreground">
        {selectionLabel ?? rangeLabel ?? `Page ${safePage} of ${safeTotal}`}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 lg:gap-8">
        {onPageSizeChange ? (
          <div className="flex items-center gap-2">
            <p className="whitespace-nowrap text-sm font-medium">Rows per page</p>
            <Select
              value={`${pageSize}`}
              onValueChange={(value) => onPageSizeChange(Number(value))}
            >
              <SelectTrigger className="h-8 w-[70px]">
                <SelectValue placeholder={`${pageSize}`} />
              </SelectTrigger>
              <SelectContent side="top">
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={`${size}`}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="flex w-[100px] items-center justify-center text-sm font-medium">
          Page {safePage} of {safeTotal}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="hidden size-8 lg:flex"
            onClick={() => onPageChange(1)}
            disabled={!canPrev}
          >
            <span className="sr-only">Go to first page</span>
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => onPageChange(safePage - 1)}
            disabled={!canPrev}
          >
            <span className="sr-only">Go to previous page</span>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => onPageChange(safePage + 1)}
            disabled={!canNext}
          >
            <span className="sr-only">Go to next page</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="hidden size-8 lg:flex"
            onClick={() => onPageChange(safeTotal)}
            disabled={!canNext}
          >
            <span className="sr-only">Go to last page</span>
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
