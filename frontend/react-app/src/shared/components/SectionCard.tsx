import type { ReactNode } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

type Props = {
  title?: string
  description?: string
  children: ReactNode
  className?: string
  headerAction?: ReactNode
  bodyClassName?: string
  footer?: ReactNode
  /** Remove default content padding (e.g. flush tables). */
  flush?: boolean
}

export function SectionCard({
  title,
  description,
  children,
  className,
  headerAction,
  bodyClassName,
  footer,
  flush = false,
}: Props) {
  const hasHeader = Boolean(title || description || headerAction)

  return (
    <Card className={cn('overflow-hidden shadow-none', className)}>
      {hasHeader ? (
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 border-b border-border pb-4">
          <div className="min-w-0 space-y-1">
            {title ? <CardTitle>{title}</CardTitle> : null}
            {description ? <CardDescription>{description}</CardDescription> : null}
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </CardHeader>
      ) : null}
      <CardContent
        className={cn(
          flush ? 'p-0' : hasHeader ? 'p-6' : 'p-6',
          !flush && 'grid gap-4',
          bodyClassName,
        )}
      >
        {children}
      </CardContent>
      {footer ? (
        <CardFooter className="border-t border-border bg-muted/20 px-6 py-4">{footer}</CardFooter>
      ) : null}
    </Card>
  )
}
