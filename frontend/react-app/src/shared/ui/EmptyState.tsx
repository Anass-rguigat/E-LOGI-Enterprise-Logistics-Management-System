import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

type Props = {
  title?: string
  message?: string
  children?: ReactNode
}

export function EmptyState({
  title = 'Nothing here yet',
  message = '',
  children,
}: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <Inbox className="h-8 w-8 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-foreground">{title}</p>
      {message ? <p className="max-w-sm text-sm text-muted-foreground">{message}</p> : null}
      {children ? <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  )
}
