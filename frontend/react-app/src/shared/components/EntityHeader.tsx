import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type Props = {
  title: string
  description?: ReactNode
  avatar?: ReactNode
  badges?: ReactNode
  actions?: ReactNode
  className?: string
}

export function EntityHeader({
  title,
  description,
  avatar,
  badges,
  actions,
  className,
}: Props) {
  return (
    <Card className={cn('shadow-none', className)}>
      <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          {avatar}
          <div className="min-w-0 space-y-2">
            <div>
              <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
                {title}
              </h1>
              {description ? (
                <div className="mt-1 text-sm text-muted-foreground">{description}</div>
              ) : null}
            </div>
            {badges ? <div className="flex flex-wrap items-center gap-2">{badges}</div> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </CardContent>
    </Card>
  )
}

export function EntityAvatar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-semibold text-primary-foreground',
        className,
      )}
      aria-hidden
    >
      {children}
    </div>
  )
}
