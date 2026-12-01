import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Employee, Warehouse } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { employeesApi } from './employees.api'
import { EMPLOYMENT_STATUS_OPTIONS } from './hr.options'
import { warehousesApi } from '../warehouse/warehouse.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { Badge } from '@/components/ui/badge'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function EmployeesListPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [rows, setRows] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const isFiltered = Boolean(debouncedQ.trim() || status || warehouseId)

  useEffect(() => {
    void warehousesApi
      .list({ size: 100 })
      .then((r) => setWarehouses(r.content))
      .catch(() => setWarehouses([]))
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [status, warehouseId, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await employeesApi.list({
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        warehouseId: warehouseId || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load employees'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedQ, page, pageSize, status, warehouseId])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const warehouseOptions = useMemo(
    () => [
      { value: '', label: 'Any warehouse' },
      ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
    ],
    [warehouses],
  )

  const columns = useMemo<ColumnDef<Employee, unknown>[]>(
    () => [
      {
        accessorKey: 'employeeNumber',
        header: 'Number',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
            {row.original.employeeNumber}
          </code>
        ),
      },
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.firstName} {row.original.lastName}
          </span>
        ),
      },
      {
        id: 'placement',
        header: 'Placement',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {[row.original.warehouseCode, row.original.departmentCode, row.original.positionCode]
              .filter(Boolean)
              .join(' / ') || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'employmentStatus',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.employmentStatus} />,
      },
      {
        id: 'user',
        header: 'User',
        cell: ({ row }) =>
          row.original.userLinked ? (
            <Badge variant="secondary">Linked</Badge>
          ) : (
            <Badge variant="outline">No login</Badge>
          ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/employees/${row.original.id}`}
              label={`View ${row.original.employeeNumber}`}
            />
            {perms.has('EMPLOYEE_UPDATE') ? (
              <TableEditAction
                to={`/employees/${row.original.id}/edit`}
                label={`Edit ${row.original.employeeNumber}`}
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
      <PageHeader title="Employees" subtitle="HR records with warehouse placement.">
        {perms.has('EMPLOYEE_CREATE') ? (
          <Link to="/employees/new">
            <Button type="button">Create employee</Button>
          </Link>
        ) : null}
      </PageHeader>

      <SectionCard title="All employees" description="Search by number, name, or email.">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter employees…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setStatus('')
            setWarehouseId('')
          }}
        >
          <FilterSelect
            value={status}
            onValueChange={setStatus}
            options={[...EMPLOYMENT_STATUS_OPTIONS]}
            placeholder="Status"
            aria-label="Status"
          />
          <FilterSelect
            value={warehouseId}
            onValueChange={setWarehouseId}
            options={warehouseOptions}
            placeholder="Warehouse"
            aria-label="Warehouse"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load employees" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No employees"
              emptyMessage="Create an employee, then invite them as a user when ready."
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
