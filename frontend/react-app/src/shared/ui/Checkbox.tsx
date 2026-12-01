import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  children: ReactNode
}

export function Checkbox({ children, id, className = '', ...rest }: Props) {
  return (
    <label className={cn('inline-flex items-center gap-2 text-sm', className)} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        className="h-4 w-4 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
        {...rest}
      />
      <span>{children}</span>
    </label>
  )
}
