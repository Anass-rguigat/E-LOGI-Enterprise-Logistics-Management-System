import { Link } from 'react-router-dom'
import { PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { InventoryPermissions } from './inventory.permissions'
import { CountPermissions } from '../count/count.permissions'
import { SectionCard } from '@/shared/components/SectionCard'

const links = [
  { to: '/inventory/balances', label: 'Balances', perm: InventoryPermissions.READ },
  { to: '/inventory/lots', label: 'Lots', perm: InventoryPermissions.READ },
  { to: '/inventory/serials', label: 'Serials', perm: InventoryPermissions.READ },
  { to: '/inventory/alerts', label: 'Alerts', perm: InventoryPermissions.ALERT_READ },
  { to: '/inventory/valuation', label: 'Valuation', perm: InventoryPermissions.READ },
  { to: '/warehouse-movements', label: 'Warehouse docs', perm: InventoryPermissions.READ },
  { to: '/inventory/movements', label: 'Stock history', perm: InventoryPermissions.READ },
  { to: '/inventory-counts', label: 'Counts', perm: CountPermissions.READ },
] as const

export function InventoryHomePage() {
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Inventory"
        subtitle="Warehouse stock ledger — receive, move, reserve and value own-org inventory."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((item) => (
          <Can key={item.to} permission={item.perm}>
            <Link to={item.to} className="block">
              <SectionCard title={item.label} description="Open">
                <span className="text-sm text-muted-foreground">{item.to}</span>
              </SectionCard>
            </Link>
          </Can>
        ))}
      </div>
    </div>
  )
}
