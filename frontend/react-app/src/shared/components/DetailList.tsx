import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type DetailItem = {
  label: string
  value: ReactNode
  fullWidth?: boolean
}

type Props = {
  items: DetailItem[]
  className?: string
}

/** shadcn settings-style detail rows: label left, value right. */
export function DetailList({ items, className }: Props) {
  return (
    <dl className={cn('m-0 divide-y divide-border', className)}>
      {items.map((item) => (
        <div
          key={item.label}
          className={cn(
            'flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6',
            item.fullWidth && 'sm:flex-col sm:gap-1',
          )}
        >
          <dt className="shrink-0 text-sm text-muted-foreground sm:w-40">{item.label}</dt>
          <dd
            className={cn(
              'm-0 min-w-0 break-words text-sm font-medium text-foreground',
              !item.fullWidth && 'sm:text-right',
            )}
          >
            {item.value ?? '—'}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** @deprecated Prefer DetailList — kept as alias for gradual migration. */
export function DetailGrid({
  items,
  className,
  columns: _columns,
}: Props & { columns?: boolean }) {
  void _columns
  return <DetailList items={items} className={className} />
}

export type { DetailItem as DetailGridItem }
