import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { Input as ShadcnInput } from '@/components/ui/input'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean
}

export function Input({ invalid, className = '', ...rest }: Props) {
  return (
    <ShadcnInput
      className={cn(invalid && 'border-destructive focus-visible:ring-destructive', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  )
}
