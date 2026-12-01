import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { receptionsApi, type Reception } from './reception.api'
import { ReceptionPermissions } from './reception.permissions'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function ReceptionsListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<Reception[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await receptionsApi.list({ q: q || undefined, status: status || undefined }))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load receptions'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, status])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<Reception>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <Link className="underline" to={`/receptions/${row.original.id}`}>
            {row.original.number}
          </Link>
        ),
      },
      { accessorKey: 'sourceType', header: 'Source' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'externalRef',
        header: 'External ref',
        cell: ({ row }) => row.original.externalRef || '—',
      },
      {
        accessorKey: 'lines',
        header: 'Lines',
        cell: ({ row }) => row.original.lines?.length ?? 0,
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Receptions unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Receptions"
        subtitle="Count, validate, approve and post goods into stock."
      >
        <Can permission={ReceptionPermissions.CREATE}>
          <Link to="/receptions/new">
            <Button type="button">New reception</Button>
          </Link>
        </Can>
        <Can permission={ReceptionPermissions.READ}>
          <Link to="/expected-arrivals">
            <Button type="button" variant="secondary">
              Expected arrivals
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search number / ref…"
        isFiltered={Boolean(q.trim() || status)}
        onReset={() => {
          setQ('')
          setStatus('')
        }}
      >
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
        emptyTitle="No receptions"
        emptyMessage="Create a reception document to post stock (ad-hoc receive is retired)."
      />
    </div>
  )
}
