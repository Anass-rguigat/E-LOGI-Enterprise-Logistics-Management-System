import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = {
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
}

/** Centered auth card for non-login flows (same shell backdrop as login-page-08). */
export function AuthCard({ title, subtitle = '', children, className }: Props) {
  return (
    <section
      className={cn(
        'w-full max-w-md rounded-2xl border border-border bg-card/95 p-6 shadow-xl backdrop-blur-2xl sm:p-8',
        className,
      )}
    >
      <header className="mb-6 space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {subtitle ? <p className="text-pretty text-sm text-muted-foreground">{subtitle}</p> : null}
      </header>
      <div>{children}</div>
    </section>
  )
}
