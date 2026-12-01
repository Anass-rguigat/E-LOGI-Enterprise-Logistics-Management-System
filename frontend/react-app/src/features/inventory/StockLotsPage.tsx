import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { StockLot } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { inventoryApi } from './inventory.api'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { BackNav } from '@/shared/components/BackNav'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function StockLotsPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<StockLot[]>([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await inventoryApi.lots({ q: q || undefined }))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load lots'))
    } finally {
      setLoading(false)
    }
  }, [auth, q])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<StockLot>[]>(
    () => [
      { accessorKey: 'lotCode', header: 'Lot' },
      {
        accessorKey: 'productId',
        header: 'Product',
        cell: ({ row }) => row.original.productId.slice(0, 8),
      },
      {
        accessorKey: 'manufacturedOn',
        header: 'Manufactured',
        cell: ({ row }) => row.original.manufacturedOn || '—',
      },
      {
        accessorKey: 'expiresOn',
        header: 'Expires',
        cell: ({ row }) => row.original.expiresOn || '—',
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'timeline',
        header: 'Timeline',
        cell: ({ row }) => (
          <Link className="underline" to={`/inventory/movements?lotId=${row.original.id}`}>
            History
          </Link>
        ),
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Lots unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/inventory" label="Inventory" />
      <PageHeader title="Lots" subtitle="Lot / batch tracking for expiry and FEFO allocation." />
      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search lot code…"
        isFiltered={Boolean(q.trim())}
        onReset={() => setQ('')}
      />
      <DataTable columns={columns} data={rows} emptyTitle="No lots" emptyMessage="Receive a LOT-tracked product to create lots." />
    </div>
  )
}
