import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { warehouseMovementsApi, type WarehouseMovement } from './movement.api'
import { MovementPermissions } from './movement.permissions'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function MovementsListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<WarehouseMovement[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [movementType, setMovementType] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(
        await warehouseMovementsApi.list({
          q: q || undefined,
          status: status || undefined,
          movementType: movementType || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load movements'))
    } finally {
      setLoading(false)
    }
  }, [auth, movementType, q, status])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<WarehouseMovement>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <Link className="underline" to={`/warehouse-movements/${row.original.id}`}>
            {row.original.number}
          </Link>
        ),
      },
      { accessorKey: 'movementType', header: 'Type' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      { accessorKey: 'reason', header: 'Reason' },
      {
        accessorKey: 'reference',
        header: 'Reference',
        cell: ({ row }) => row.original.reference || '—',
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Movements unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Warehouse movements"
        subtitle="Putaway, replenish, pick, pack, relocate and inter-warehouse transfer."
      >
        <Can permission={MovementPermissions.CREATE}>
          <Link to="/warehouse-movements/new">
            <Button type="button">New movement</Button>
          </Link>
        </Can>
      </PageHeader>

      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search number / reason / ref…"
        isFiltered={Boolean(q.trim() || status || movementType)}
        onReset={() => {
          setQ('')
          setStatus('')
          setMovementType('')
        }}
      >
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={movementType}
          onChange={(e) => setMovementType(e.target.value)}
          aria-label="Type filter"
        >
          <option value="">Any type</option>
          {['RELOCATE', 'PUTAWAY', 'REPLENISH', 'PICK', 'PACK', 'TRANSFER'].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Status filter"
        >
          <option value="">Any status</option>
          {['DRAFT', 'VALIDATED', 'APPROVED', 'POSTED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </FilterToolbar>

      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No movements"
        emptyMessage="Create a movement document to relocate or transfer stock."
      />
    </div>
  )
}
