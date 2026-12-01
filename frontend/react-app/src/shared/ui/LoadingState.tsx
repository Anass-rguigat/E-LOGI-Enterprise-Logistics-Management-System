import { Loader2 } from 'lucide-react'

type Props = { label?: string }

export function LoadingState({ label = 'Loading…' }: Props) {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground" role="status" aria-live="polite">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span>{label}</span>
    </div>
  )
}
