import type { FormEventHandler, ReactNode } from 'react'
import { SectionCard } from './SectionCard'
import { FormGrid, FormGridFull } from './FormGrid'
import { cn } from '@/lib/utils'

type FormSectionProps = {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
  bodyClassName?: string
}

/** Card wrapper for a form block — matches shadcn settings/form cards. */
export function FormSection({
  title,
  description,
  children,
  footer,
  className,
  bodyClassName,
}: FormSectionProps) {
  return (
    <SectionCard
      title={title}
      description={description}
      footer={footer}
      className={className}
      bodyClassName={bodyClassName}
    >
      {children}
    </SectionCard>
  )
}

type FormActionsProps = {
  children: ReactNode
  error?: string
  className?: string
}

export function FormActions({ children, error, className }: FormActionsProps) {
  return (
    <div className={cn('flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="min-h-5 text-sm text-destructive" role={error ? 'alert' : undefined}>
        {error || null}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

type FormPageProps = {
  onSubmit: FormEventHandler<HTMLFormElement>
  children: ReactNode
  className?: string
}

export function FormPage({ onSubmit, children, className }: FormPageProps) {
  return (
    <form onSubmit={onSubmit} noValidate className={cn('grid gap-6', className)}>
      {children}
    </form>
  )
}

export { FormGrid, FormGridFull }
