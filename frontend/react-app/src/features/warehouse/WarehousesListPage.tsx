import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Warehouse } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { warehousesApi } from './warehouse.api'
import { WAREHOUSE_STATUS_OPTIONS } from './warehouse.options'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function WarehousesListPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [rows, setRows] = useState<Warehouse[]>([])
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
      const result = await warehousesApi.list({
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load warehouses'))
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

  const columns = useMemo<ColumnDef<Warehouse, unknown>[]>(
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
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'location',
        header: 'Location',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {[row.original.city, row.original.countryCode].filter(Boolean).join(', ') || '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/warehouses/${row.original.id}`}
              label={`View ${row.original.code}`}
            />
            {perms.has('WAREHOUSE_UPDATE') ? (
              <TableEditAction
                to={`/warehouses/${row.original.id}/edit`}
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
      <PageHeader title="Warehouses" subtitle="Sites and facilities for logistics operations.">
        {perms.has('WAREHOUSE_CREATE') ? (
          <Link to="/warehouses/new">
            <Button type="button">Create warehouse</Button>
          </Link>
        ) : null}
      </PageHeader>

      <SectionCard title="All warehouses" description="Search by code, name, or city.">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter warehouses…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setStatus('')
          }}
        >
          <FilterSelect
            value={status}
            onValueChange={setStatus}
            options={[...WAREHOUSE_STATUS_OPTIONS]}
            placeholder="Status"
            aria-label="Status"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load warehouses" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No warehouses"
              emptyMessage="Create a warehouse to start structuring departments and positions."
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
