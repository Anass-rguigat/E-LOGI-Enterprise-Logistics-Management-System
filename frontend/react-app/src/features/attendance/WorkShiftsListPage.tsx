import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { Department, JobPosition, Warehouse, WorkShift } from '../../core/api/page.types'
import { AttendancePermissions } from './attendance.permissions'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  useToast,
} from '../../shared/ui'
import { workShiftsApi } from './attendance.api'
import { WORK_SHIFT_ACTIVE_OPTIONS } from './attendance.options'
import { warehousesApi, departmentsApi, positionsApi } from '../warehouse/warehouse.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction } from '@/shared/components/TableRowActions'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { Badge } from '@/components/ui/badge'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function WorkShiftsListPage() {
  const auth = useAuth()
  const toast = useToast()

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [active, setActive] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [positionId, setPositionId] = useState('')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [rows, setRows] = useState<WorkShift[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<WorkShift | null>(null)
  const [busy, setBusy] = useState(false)
  const isFiltered = Boolean(
    debouncedQ.trim() || active || warehouseId || departmentId || positionId,
  )

  useEffect(() => {
    void warehousesApi
      .list({ size: 100 })
      .then((r) => setWarehouses(r.content))
      .catch(() => setWarehouses([]))
  }, [])

  useEffect(() => {
    if (!warehouseId) {
      setDepartments([])
      setDepartmentId('')
      setPositions([])
      setPositionId('')
      return
    }
    void departmentsApi
      .list(warehouseId, { size: 100 })
      .then((r) => setDepartments(r.content))
      .catch(() => setDepartments([]))
    setDepartmentId('')
    setPositions([])
    setPositionId('')
  }, [warehouseId])

  useEffect(() => {
    if (!departmentId) {
      setPositions([])
      setPositionId('')
      return
    }
    void positionsApi
      .list(departmentId, { size: 100 })
      .then((r) => setPositions(r.content))
      .catch(() => setPositions([]))
    setPositionId('')
  }, [departmentId])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [active, warehouseId, departmentId, positionId, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await workShiftsApi.list({
        q: debouncedQ.trim() || undefined,
        active: active === '' ? undefined : active === 'true',
        warehouseId: warehouseId || undefined,
        departmentId: departmentId || undefined,
        positionId: positionId || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load work shifts'))
    } finally {
      setLoading(false)
    }
  }, [active, auth, debouncedQ, departmentId, page, pageSize, positionId, warehouseId])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  async function confirmDelete() {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await workShiftsApi.remove(deleteTarget.id)
      toast.success('Work shift deleted')
      setDeleteTarget(null)
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteTarget(null)
    } finally {
      setBusy(false)
    }
  }

  const warehouseOptions = useMemo(
    () => [
      { value: '', label: 'Any warehouse' },
      ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
    ],
    [warehouses],
  )
  const departmentOptions = useMemo(
    () => [
      { value: '', label: 'Any department' },
      ...departments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` })),
    ],
    [departments],
  )
  const positionOptions = useMemo(
    () => [
      { value: '', label: 'Any position' },
      ...positions.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
    ],
    [positions],
  )

  const columns = useMemo<ColumnDef<WorkShift, unknown>[]>(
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
        id: 'placement',
        header: 'Scope',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {[
              row.original.warehouseCode,
              row.original.departmentCode || 'All depts',
              row.original.positionCode || (row.original.departmentId ? 'All positions' : null),
            ]
              .filter(Boolean)
              .join(' / ')}
          </span>
        ),
      },
      {
        id: 'hours',
        header: 'Hours',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.startTime?.slice(0, 5)} – {row.original.endTime?.slice(0, 5)}
            {row.original.crossesMidnight ? ' (+1)' : ''}
          </span>
        ),
      },
      {
        id: 'break',
        header: 'Break',
        cell: ({ row }) => `${row.original.breakMinutes}m`,
      },
      {
        id: 'active',
        header: 'Active',
        cell: ({ row }) =>
          row.original.active ? (
            <StatusBadge status="ACTIVE" />
          ) : (
            <Badge variant="outline">Inactive</Badge>
          ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <Can permission={AttendancePermissions.MANAGE_SHIFTS}>
              <TableEditAction
                to={`/work-shifts/${row.original.id}/edit`}
                label={`Edit ${row.original.code}`}
              />
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                title="Delete"
                aria-label={`Delete ${row.original.code}`}
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Can>
          </TableActions>
        ),
      },
    ],
    [],
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Work shifts"
        subtitle="Warehouse-scoped shift catalog for attendance scheduling."
      >
        <Can permission={AttendancePermissions.MANAGE_SHIFTS}>
          <Link to="/work-shifts/new">
            <Button type="button">Create shift</Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Shifts by organisation">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter shifts…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setActive('')
            setWarehouseId('')
            setDepartmentId('')
            setPositionId('')
          }}
        >
          <FilterSelect
            value={warehouseId}
            onValueChange={setWarehouseId}
            options={warehouseOptions}
            placeholder="Warehouse"
            aria-label="Warehouse"
          />
          <FilterSelect
            value={departmentId}
            onValueChange={setDepartmentId}
            options={departmentOptions}
            placeholder="Department"
            aria-label="Department"
          />
          <FilterSelect
            value={positionId}
            onValueChange={setPositionId}
            options={positionOptions}
            placeholder="Position"
            aria-label="Position"
          />
          <FilterSelect
            value={active}
            onValueChange={setActive}
            options={[...WORK_SHIFT_ACTIVE_OPTIONS]}
            placeholder="Active"
            aria-label="Active"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load work shifts" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No work shifts"
              emptyMessage="Create a warehouse-scoped shift for attendance."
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete work shift?"
        description={`Soft-delete ${deleteTarget?.code ?? 'this shift'}.`}
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
