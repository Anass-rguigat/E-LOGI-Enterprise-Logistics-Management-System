import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

type Props = {
  title?: string
  message?: string
  children?: ReactNode
}

export function ErrorState({
  title = 'Something went wrong',
  message = '',
  children,
}: Props) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-5" role="alert">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" aria-hidden />
        <div className="min-w-0">
          <p className="font-medium text-destructive">{title}</p>
          {message ? <p className="mt-1 text-sm text-destructive/90">{message}</p> : null}
          {children ? <div className="mt-3 flex flex-wrap gap-2">{children}</div> : null}
        </div>
      </div>
    </div>
  )
}
