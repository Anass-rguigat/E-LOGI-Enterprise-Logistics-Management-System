import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { StockValuationLine, Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { inventoryApi } from './inventory.api'
import { DataTable } from '@/shared/components/DataTable'
import { BackNav } from '@/shared/components/BackNav'

export function StockValuationPage() {
  const auth = useAuth()
  const [lines, setLines] = useState<StockValuationLine[]>([])
  const [total, setTotal] = useState(0)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, valuation] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        inventoryApi.valuation(warehouseId || undefined),
      ])
      setWarehouses(wh.content)
      setLines(valuation.lines)
      setTotal(valuation.totalValue)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load valuation'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<StockValuationLine>[]>(
    () => [
      { accessorKey: 'productSku', header: 'SKU' },
      { accessorKey: 'productName', header: 'Product' },
      { accessorKey: 'qtyOnHand', header: 'Qty' },
      { accessorKey: 'standardCost', header: 'Unit cost' },
      { accessorKey: 'currency', header: 'Currency' },
      { accessorKey: 'value', header: 'Value' },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Valuation unavailable" message={error}>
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
        title="Stock valuation"
        subtitle={`Standard-cost total: ${total.toFixed(4)}`}
      >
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
      </PageHeader>
      <DataTable
        columns={columns}
        data={lines}
        emptyTitle="No valued stock"
        emptyMessage="Set product standard cost and receive stock to see valuation."
      />
    </div>
  )
}
