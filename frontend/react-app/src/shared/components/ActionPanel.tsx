import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ActionItemProps = {
  title: string
  description: string
  children: ReactNode
  className?: string
}

export function ActionItem({ title, description, children, className }: ActionItemProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border bg-card p-4',
        className,
      )}
    >
      <div className="space-y-1">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-2">{children}</div>
    </div>
  )
}

type ActionGridProps = {
  children: ReactNode
  className?: string
}

export function ActionGrid({ children, className }: ActionGridProps) {
  return (
    <div className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-3', className)}>{children}</div>
  )
}
