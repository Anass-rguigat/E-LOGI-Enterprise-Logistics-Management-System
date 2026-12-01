import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type Props = {
  label: string
  value: string | number
  hint?: string
  icon?: LucideIcon
  className?: string
}

export function KpiCard({ label, value, hint, icon: Icon, className }: Props) {
  return (
    <Card className={cn(className)}>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground">
            {value}
          </p>
          {hint ? <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {Icon ? (
          <div className="rounded-md bg-accent p-2 text-accent-foreground">
            <Icon className="h-4 w-4" aria-hidden />
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
