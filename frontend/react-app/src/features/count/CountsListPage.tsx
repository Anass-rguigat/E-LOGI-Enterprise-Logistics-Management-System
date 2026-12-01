import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { inventoryCountsApi, type InventoryCount } from './count.api'
import { CountPermissions } from './count.permissions'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function CountsListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<InventoryCount[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [countScope, setCountScope] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(
        await inventoryCountsApi.list({
          q: q || undefined,
          status: status || undefined,
          countScope: countScope || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load counts'))
    } finally {
      setLoading(false)
    }
  }, [auth, countScope, q, status])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<InventoryCount>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <Link className="underline" to={`/inventory-counts/${row.original.id}`}>
            {row.original.number}
          </Link>
        ),
      },
      { accessorKey: 'countScope', header: 'Scope' },
      { accessorKey: 'countMode', header: 'Mode' },
      {
        accessorKey: 'blindCount',
        header: 'Blind',
        cell: ({ row }) => (row.original.blindCount ? 'Yes' : 'No'),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Counts unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Inventory counts"
        subtitle="Physical, partial and cycle counts with variance posting."
      >
        <Can permission={CountPermissions.CREATE}>
          <Link to="/inventory-counts/new">
            <Button type="button">New count</Button>
          </Link>
        </Can>
      </PageHeader>

      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search number / notes…"
        isFiltered={Boolean(q.trim() || status || countScope)}
        onReset={() => {
          setQ('')
          setStatus('')
          setCountScope('')
        }}
      >
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Status"
        >
          <option value="">All statuses</option>
          {['DRAFT', 'VALIDATED', 'APPROVED', 'POSTED', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={countScope}
          onChange={(e) => setCountScope(e.target.value)}
          aria-label="Scope"
        >
          <option value="">All scopes</option>
          {['FULL', 'PARTIAL', 'CYCLE'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </FilterToolbar>

      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No counts"
        emptyMessage="Create an inventory count to reconcile stock."
      />
    </div>
  )
}
