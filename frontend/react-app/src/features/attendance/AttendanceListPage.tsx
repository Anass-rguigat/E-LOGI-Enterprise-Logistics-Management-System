import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Download, Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { AttendanceRecord, Department, Warehouse, WorkShift } from '../../core/api/page.types'
import { AttendancePermissions } from './attendance.permissions'
import {
  Button,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Pagination,
  useToast,
} from '../../shared/ui'
import { attendanceApi, workShiftsApi } from './attendance.api'
import { ATTENDANCE_STATUS_OPTIONS } from './attendance.options'
import { formatDate, formatDateTime, formatMinutes } from './attendance.format'
import { warehousesApi, departmentsApi } from '../warehouse/warehouse.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

/** Manager view: search/manage attendance for employees (manual entry lives separately). */
export function AttendanceListPage() {
  const auth = useAuth()
  const toast = useToast()

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [shiftId, setShiftId] = useState('')
  const [attendanceStatus, setAttendanceStatus] = useState('')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [shifts, setShifts] = useState<WorkShift[]>([])
  const [rows, setRows] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)

  const isFiltered = Boolean(
    debouncedQ.trim() ||
      dateFrom ||
      dateTo ||
      warehouseId ||
      departmentId ||
      shiftId ||
      attendanceStatus,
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
      return
    }
    void departmentsApi
      .list(warehouseId, { size: 100 })
      .then((r) => setDepartments(r.content))
      .catch(() => setDepartments([]))
    setDepartmentId('')
  }, [warehouseId])

  useEffect(() => {
    void workShiftsApi
      .listActive({
        warehouseId: warehouseId || undefined,
        departmentId: departmentId || undefined,
      })
      .then(setShifts)
      .catch(() => setShifts([]))
    setShiftId('')
  }, [warehouseId, departmentId])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [dateFrom, dateTo, warehouseId, departmentId, shiftId, attendanceStatus, pageSize])

  const filterParams = useMemo(
    () => ({
      q: debouncedQ.trim() || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      warehouseId: warehouseId || undefined,
      departmentId: departmentId || undefined,
      shiftId: shiftId || undefined,
      attendanceStatus: attendanceStatus || undefined,
    }),
    [attendanceStatus, dateFrom, dateTo, debouncedQ, departmentId, shiftId, warehouseId],
  )

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await attendanceApi.list({
        ...filterParams,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load attendance'))
    } finally {
      setLoading(false)
    }
  }, [auth, filterParams, page, pageSize])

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
      await attendanceApi.remove(deleteTarget.id)
      toast.success('Attendance deleted')
      setDeleteTarget(null)
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteTarget(null)
    } finally {
      setBusy(false)
    }
  }

  async function doExport() {
    setExporting(true)
    try {
      await attendanceApi.export(filterParams)
      toast.success('Export downloaded')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Export failed'))
    } finally {
      setExporting(false)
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
  const shiftOptions = useMemo(
    () => [
      { value: '', label: 'Any shift' },
      ...shifts.map((s) => ({
        value: s.id,
        label: `${s.code} — ${s.name}${s.departmentCode ? ` (${s.departmentCode})` : ''}`,
      })),
    ],
    [shifts],
  )

  const columns = useMemo<ColumnDef<AttendanceRecord, unknown>[]>(
    () => [
      {
        accessorKey: 'attendanceDate',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.attendanceDate),
      },
      {
        id: 'employee',
        header: 'Employee',
        cell: ({ row }) => (
          <div className="grid gap-0.5">
            <span className="font-medium">{row.original.employeeName || '—'}</span>
            <code className="text-xs text-muted-foreground">
              {row.original.employeeNumber || row.original.employeeId}
            </code>
          </div>
        ),
      },
      {
        id: 'placement',
        header: 'Site',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {[row.original.warehouseCode, row.original.departmentCode, row.original.shiftCode]
              .filter(Boolean)
              .join(' / ') || '—'}
          </span>
        ),
      },
      {
        id: 'times',
        header: 'In / Out',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDateTime(row.original.checkInAt)}
            <br />
            {formatDateTime(row.original.checkOutAt)}
          </span>
        ),
      },
      {
        id: 'worked',
        header: 'Worked',
        cell: ({ row }) => formatMinutes(row.original.workedMinutes),
      },
      {
        accessorKey: 'attendanceStatus',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.attendanceStatus} />,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/attendance/${row.original.id}`}
              label={`View ${row.original.employeeNumber || row.original.id}`}
            />
            <Can permission={AttendancePermissions.UPDATE}>
              <TableEditAction
                to={`/attendance/${row.original.id}/edit`}
                label={`Edit ${row.original.employeeNumber || row.original.id}`}
              />
            </Can>
            <Can permission={AttendancePermissions.DELETE}>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                title="Delete"
                aria-label="Delete"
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
        title="Attendance records"
        subtitle="View and manage attendance for employees. Employee check-in/out is on My attendance."
      >
        <div className="flex flex-wrap gap-2">
          <Can permission={AttendancePermissions.EXPORT}>
            <Button
              type="button"
              variant="secondary"
              loading={exporting}
              onClick={() => void doExport()}
            >
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
          </Can>
          <Can permission={AttendancePermissions.CREATE}>
            <Link to="/attendance/new">
              <Button type="button">Manual entry</Button>
            </Link>
          </Can>
        </div>
      </PageHeader>

      <SectionCard title="All records" description="Filter by date, warehouse, department, or shift.">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter by employee…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setDateFrom('')
            setDateTo('')
            setWarehouseId('')
            setDepartmentId('')
            setShiftId('')
            setAttendanceStatus('')
          }}
        >
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="h-8 w-auto"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="h-8 w-auto"
          />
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
            value={shiftId}
            onValueChange={setShiftId}
            options={shiftOptions}
            placeholder="Shift"
            aria-label="Shift"
          />
          <FilterSelect
            value={attendanceStatus}
            onValueChange={setAttendanceStatus}
            options={[...ATTENDANCE_STATUS_OPTIONS]}
            placeholder="Status"
            aria-label="Attendance status"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load attendance" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No attendance records"
              emptyMessage="Adjust filters or create a manual entry."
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
        title="Delete attendance?"
        description="This soft-deletes the attendance record."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
