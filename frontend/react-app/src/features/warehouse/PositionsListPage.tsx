import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { JobPosition } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { positionsApi } from './warehouse.api'
import { DEPARTMENT_STATUS_OPTIONS } from './warehouse.options'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { Badge } from '@/components/ui/badge'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

const POSITION_STATUS_FILTER = DEPARTMENT_STATUS_OPTIONS

export function PositionsListPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [rows, setRows] = useState<JobPosition[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const isFiltered = Boolean(debouncedQ.trim() || status)

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [status, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await positionsApi.listAll({
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load positions'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedQ, page, pageSize, status])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const columns = useMemo<ColumnDef<JobPosition, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.code}</code>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        id: 'department',
        header: 'Department',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.departmentCode || row.original.departmentName || '—'}
          </span>
        ),
      },
      {
        id: 'warehouse',
        header: 'Warehouse',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.warehouseCode || '—'}</span>
        ),
      },
      {
        accessorKey: 'jobFamily',
        header: 'Family',
        cell: ({ row }) => <Badge variant="outline">{row.original.jobFamily}</Badge>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/positions/${row.original.id}`}
              label={`View ${row.original.code}`}
            />
            {perms.has('POSITION_UPDATE') ? (
              <TableEditAction
                to={`/positions/${row.original.id}/edit`}
                label={`Edit ${row.original.code}`}
              />
            ) : null}
          </TableActions>
        ),
      },
    ],
    [perms],
  )

  return (
    <div className="grid gap-6">
      <PageHeader title="Positions" subtitle="Job / work postes across departments.">
        {perms.has('POSITION_CREATE') ? (
          <Link to="/positions/new">
            <Button type="button">Create position</Button>
          </Link>
        ) : null}
      </PageHeader>

      <SectionCard title="All positions" description="Search by code or name.">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter positions…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setStatus('')
          }}
        >
          <FilterSelect
            value={status}
            onValueChange={setStatus}
            options={[...POSITION_STATUS_FILTER]}
            placeholder="Status"
            aria-label="Status"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load positions" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No positions"
              emptyMessage="Create a job position under a department to get started."
            />
            {totalElements > 0 ? (
              <Pagination
                page={page + 1}
                totalPages={totalPages}
                totalItems={totalElements}
                pageSize={pageSize}
                onPageChange={(oneBased) => setPage(oneBased - 1)}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(0)
                }}
              />
            ) : null}
          </>
        )}
      </SectionCard>
    </div>
  )
}
