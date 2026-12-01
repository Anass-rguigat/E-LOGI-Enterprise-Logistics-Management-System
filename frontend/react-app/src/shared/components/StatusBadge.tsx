import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline'> = {
  ACTIVE: 'success',
  INVITED: 'secondary',
  SUSPENDED: 'warning',
  DISABLED: 'destructive',
  DELETED: 'outline',
  SUCCESS: 'success',
  FAILURE: 'destructive',
  PENDING: 'warning',
  PENDING_ACTIVATION: 'warning',
  PRESENT: 'success',
  LATE: 'warning',
  ABSENT: 'destructive',
  ON_LEAVE: 'secondary',
  INCOMPLETE: 'warning',
  EARLY_DEPARTURE: 'warning',
  OVERTIME: 'secondary',
  REST_DAY: 'outline',
  HOLIDAY: 'outline',
  DRAFT: 'outline',
  PENDING_VALIDATION: 'warning',
  VALIDATED: 'success',
  REJECTED: 'destructive',
  CLOSED: 'secondary',
  APPROVED: 'success',
  CANCELLED: 'outline',
  OPEN: 'success',
}

type Props = {
  status: string
  className?: string
}

export function StatusBadge({ status, className }: Props) {
  const key = status.toUpperCase()
  return (
    <Badge variant={STATUS_VARIANT[key] ?? 'outline'} className={cn(className)}>
      {status}
    </Badge>
  )
}
