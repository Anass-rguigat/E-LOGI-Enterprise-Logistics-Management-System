import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { expectedArrivalsApi, type ExpectedArrival } from './reception.api'
import { ReceptionPermissions } from './reception.permissions'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { BackNav } from '@/shared/components/BackNav'

export function ExpectedArrivalsListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<ExpectedArrival[]>([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await expectedArrivalsApi.list({ q: q || undefined }))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load expected arrivals'))
    } finally {
      setLoading(false)
    }
  }, [auth, q])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<ExpectedArrival>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <Link className="underline" to={`/expected-arrivals/${row.original.id}`}>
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
        accessorKey: 'carrierRef',
        header: 'Carrier / BOL',
        cell: ({ row }) => row.original.carrierRef || '—',
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Expected arrivals unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/receptions" label="Receptions" />
      <PageHeader title="Expected arrivals" subtitle="Plan inbound goods from transport or another warehouse.">
        <Can permission={ReceptionPermissions.CREATE}>
          <Link to="/expected-arrivals/new">
            <Button type="button">New expected arrival</Button>
          </Link>
        </Can>
      </PageHeader>
      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search number / ref…"
        isFiltered={Boolean(q.trim())}
        onReset={() => setQ('')}
      />
      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No expected arrivals"
        emptyMessage="Create a plan for EXTERNAL or INTER_WAREHOUSE inbound."
      />
    </div>
  )
}
