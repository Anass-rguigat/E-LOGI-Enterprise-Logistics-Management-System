import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader, Select } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { logisticsRequestsApi, type LogisticsRequest } from './logistics.api'

export function LogisticsAlertsPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<LogisticsRequest[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, delayed] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        logisticsRequestsApi.delayed(warehouseId || undefined),
      ])
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      setRows(delayed)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load delayed alerts'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<LogisticsRequest, unknown>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <Link
            className="font-mono text-sm font-medium underline-offset-2 hover:underline"
            to={`/logistics/requests/${row.original.id}`}
          >
            {row.original.number}
          </Link>
        ),
      },
      { accessorKey: 'title', header: 'Title' },
      {
        accessorKey: 'requestType',
        header: 'Type',
        cell: ({ row }) => row.original.requestType.replaceAll('_', ' '),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'dueAt',
        header: 'Due',
        cell: ({ row }) =>
          row.original.dueAt ? new Date(row.original.dueAt).toLocaleString() : '—',
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Link to={`/logistics/requests/${row.original.id}`}>
            <Button type="button" variant="secondary">
              Open request
            </Button>
          </Link>
        ),
      },
    ],
    [],
  )

  if (loading && !rows.length && !error) return <LoadingState />
  if (error && !rows.length) {
    return (
      <ErrorState title="Alerts unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Delayed operations"
        subtitle="Approved or in-progress requests past their due date. Open a row to assign, execute tasks, or cancel."
      >
        <Select
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          options={[
            { value: '', label: 'All warehouses' },
            ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
          ]}
        />
        <Link to="/logistics/dashboard">
          <Button type="button" variant="secondary">
            Dashboard
          </Button>
        </Link>
      </PageHeader>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No delayed requests. Create one with a past Due date, then Validate → Approve and leave
          tasks unfinished.
        </p>
      ) : (
        <DataTable columns={columns} data={rows} />
      )}
    </div>
  )
}
