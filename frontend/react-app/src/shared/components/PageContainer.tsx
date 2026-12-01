import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Breadcrumbs } from './Breadcrumbs'

type Props = {
  children: ReactNode
  className?: string
  showBreadcrumbs?: boolean
  fullWidth?: boolean
}

export function PageContainer({
  children,
  className,
  showBreadcrumbs = true,
  fullWidth = true,
}: Props) {
  return (
    <div className={cn('mx-auto w-full px-4 py-5 sm:px-6 lg:px-8', !fullWidth && 'max-w-5xl', className)}>
      {showBreadcrumbs ? <Breadcrumbs /> : null}
      {children}
    </div>
  )
}
