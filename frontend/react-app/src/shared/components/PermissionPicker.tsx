import type { CatalogPermission } from '@/core/api/page.types'
import { ChoiceCard } from './ChoiceCard'
import { cn } from '@/lib/utils'

type Props = {
  modules: [string, CatalogPermission[]][]
  selected: Set<string>
  onToggle: (code: string) => void
  idPrefix?: string
  className?: string
}

export function PermissionPicker({
  modules,
  selected,
  onToggle,
  idPrefix = 'perm',
  className,
}: Props) {
  if (!modules.length) {
    return <p className="text-sm text-muted-foreground">No permissions match this filter.</p>
  }

  return (
    <div className={cn('grid gap-4', className)}>
      {modules.map(([module, items]) => (
        <div key={module} className="overflow-hidden rounded-lg border border-border">
          <div className="border-b border-border bg-muted/40 px-4 py-2 text-sm font-medium text-foreground">
            {module}
          </div>
          <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <ChoiceCard
                key={p.code}
                id={`${idPrefix}-${p.code}`}
                title={<code className="text-xs">{p.code}</code>}
                description={p.description || 'No description'}
                checked={selected.has(p.code)}
                onChange={() => onToggle(p.code)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
