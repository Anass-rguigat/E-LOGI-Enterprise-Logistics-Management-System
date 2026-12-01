import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = {
  children: ReactNode
  className?: string
}

export function FormGrid({ children, className }: Props) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>
  )
}

export function FormGridFull({ children, className }: Props) {
  return <div className={cn('sm:col-span-2', className)}>{children}</div>
}
