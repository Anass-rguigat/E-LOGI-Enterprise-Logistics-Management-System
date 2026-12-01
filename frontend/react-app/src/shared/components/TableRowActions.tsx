import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

const linkClass =
  'inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground'

type ViewProps = { to: string; label: string }
type EditProps = { to: string; label: string }

export function TableViewAction({ to, label }: ViewProps) {
  return (
    <Link to={to} className={linkClass} title="View details" aria-label={label}>
      <Eye className="h-4 w-4" />
    </Link>
  )
}

export function TableEditAction({ to, label }: EditProps) {
  return (
    <Link to={to} className={linkClass} title="Edit" aria-label={label}>
      <Pencil className="h-4 w-4" />
    </Link>
  )
}

export function TableActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('inline-flex items-center justify-end gap-1', className)}>{children}</div>
  )
}