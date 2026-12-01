import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'title'> & {
  title: ReactNode
  description?: ReactNode
  className?: string
}

/** Checkbox/radio option card — shadcn-style selectable tile. */
export function ChoiceCard({
  id,
  title,
  description,
  className,
  checked,
  ...rest
}: Props) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted/40',
        checked && 'border-foreground/30 bg-muted/50',
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
        checked={checked}
        {...rest}
      />
      <span className="min-w-0 space-y-0.5">
        <span className="block text-sm font-medium text-foreground">{title}</span>
        {description ? (
          <span className="block text-xs text-muted-foreground">{description}</span>
        ) : null}
      </span>
    </label>
  )
}

type ChoiceGridProps = {
  children: ReactNode
  className?: string
}

export function ChoiceGrid({ children, className }: ChoiceGridProps) {
  return (
    <div className={cn('grid gap-2 sm:grid-cols-2 lg:grid-cols-3', className)}>{children}</div>
  )
}
