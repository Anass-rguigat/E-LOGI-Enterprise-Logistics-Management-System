import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader, Select } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { logisticsRequestsApi, type LogisticsRequest } from './logistics.api'
import { LogisticsPermissions } from './logistics.permissions'

export function RequestsListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<LogisticsRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [requestType, setRequestType] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(
        await logisticsRequestsApi.list({
          q: q || undefined,
          status: status || undefined,
          requestType: requestType || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load requests'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, requestType, status])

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
      {
        accessorKey: 'requestType',
        header: 'Type',
        cell: ({ row }) => row.original.requestType.replaceAll('_', ' '),
      },
      { accessorKey: 'title', header: 'Title' },
      { accessorKey: 'priority', header: 'Priority' },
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
              Open · Validate / Approve
            </Button>
          </Link>
        ),
      },
    ],
    [],
  )

  if (loading && !rows.length) return <LoadingState />
  if (error && !rows.length) {
    return (
      <ErrorState title="Requests unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Logistics requests"
        subtitle="Create a request, then open it to Validate → Approve → run linked tasks."
      >
        <Can permission={LogisticsPermissions.CREATE}>
          <Link to="/logistics/requests/new">
            <Button type="button">New request</Button>
          </Link>
        </Can>
        <Link to="/logistics/dashboard">
          <Button type="button" variant="secondary">
            Dashboard
          </Button>
        </Link>
        <Link to="/logistics/alerts">
          <Button type="button" variant="secondary">
            Delayed alerts
          </Button>
        </Link>
      </PageHeader>
      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        onReset={() => {
          setQ('')
          setStatus('')
          setRequestType('')
        }}
        isFiltered={Boolean(q.trim() || status || requestType)}
      >
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: '', label: 'All statuses' },
            ...['DRAFT', 'VALIDATED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map(
              (s) => ({ value: s, label: s }),
            ),
          ]}
        />
        <Select
          value={requestType}
          onChange={(e) => setRequestType(e.target.value)}
          options={[
            { value: '', label: 'All types' },
            { value: 'INTERNAL_MOVE', label: 'Internal movement' },
            { value: 'WAREHOUSE_TRANSFER', label: 'Warehouse transfer' },
            { value: 'DEPT_TO_WAREHOUSE', label: 'Department → warehouse' },
            { value: 'WAREHOUSE_TO_WAREHOUSE', label: 'Warehouse → warehouse' },
          ]}
        />
      </FilterToolbar>
      <DataTable columns={columns} data={rows} />
    </div>
  )
}
