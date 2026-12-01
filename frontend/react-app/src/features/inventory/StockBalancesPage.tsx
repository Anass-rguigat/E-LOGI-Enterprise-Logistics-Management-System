import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { StockBalance, Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { productsApi } from '../product/product.api'
import { inventoryApi } from './inventory.api'
import { DataTable } from '@/shared/components/DataTable'
import { BackNav } from '@/shared/components/BackNav'

export function StockBalancesPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<StockBalance[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [productLabels, setProductLabels] = useState<Record<string, string>>({})
  const [warehouseId, setWarehouseId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, balances] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        inventoryApi.balances({ warehouseId: warehouseId || undefined }),
      ])
      setWarehouses(wh.content)
      setRows(balances)
      const productIds = [...new Set(balances.map((b) => b.productId))]
      const labels: Record<string, string> = {}
      await Promise.all(
        productIds.map(async (id) => {
          try {
            const p = await productsApi.get(id)
            labels[id] = `${p.sku} — ${p.name}`
          } catch {
            labels[id] = id.slice(0, 8)
          }
        }),
      )
      setProductLabels(labels)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load stock balances'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<StockBalance>[]>(
    () => [
      {
        accessorKey: 'productId',
        header: 'Product',
        cell: ({ row }) => productLabels[row.original.productId] || row.original.productId.slice(0, 8),
      },
      {
        accessorKey: 'locationId',
        header: 'Location',
        cell: ({ row }) => row.original.locationId.slice(0, 8),
      },
      {
        accessorKey: 'lotId',
        header: 'Lot',
        cell: ({ row }) => row.original.lotId?.slice(0, 8) || '—',
      },
      { accessorKey: 'qtyOnHand', header: 'On hand' },
      { accessorKey: 'qtyReserved', header: 'Reserved' },
      { accessorKey: 'qtyBlocked', header: 'Blocked' },
      { accessorKey: 'qtyAvailable', header: 'Available' },
    ],
    [productLabels],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Stock balances unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/inventory" label="Inventory" />
      <PageHeader
        title="Stock balances"
        subtitle="On-hand, reserved and blocked quantities by location."
      >
        <Link to="/receptions/new">
          <Button type="button">New reception</Button>
        </Link>
        <Link to="/warehouse-movements/new">
          <Button type="button" variant="secondary">
            New movement
          </Button>
        </Link>
        <Link to="/inventory-counts/new">
          <Button type="button" variant="secondary">
            New count
          </Button>
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          aria-label="Warehouse filter"
        >
          <option value="">All warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} — {w.name}
            </option>
          ))}
        </select>
        {warehouseId ? (
          <Button type="button" variant="secondary" onClick={() => setWarehouseId('')}>
            Clear
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No stock"
        emptyMessage="Receive inventory to a storage location to create balances."
      />
    </div>
  )
}
