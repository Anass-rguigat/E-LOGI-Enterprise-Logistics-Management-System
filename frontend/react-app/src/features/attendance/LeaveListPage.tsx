import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { LeaveRequest } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { leavesApi } from './leave.api'
import { LEAVE_STATUS_OPTIONS, LEAVE_TYPE_OPTIONS } from './leave.options'
import { LeavePermissions, LEAVE_REQUEST_ANY } from './leave.permissions'
import { formatDate } from './attendance.format'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableViewAction } from '@/shared/components/TableRowActions'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function LeaveListPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const canManage = perms.has(LeavePermissions.READ) || perms.has(LeavePermissions.APPROVE)
  const ownOnly = !canManage

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [leaveType, setLeaveType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [rows, setRows] = useState<LeaveRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  const isFiltered = Boolean(debouncedQ.trim() || status || leaveType || dateFrom || dateTo)

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [status, leaveType, dateFrom, dateTo, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await leavesApi.list({
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        leaveType: leaveType || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        ownOnly,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load leave requests'))
    } finally {
      setLoading(false)
    }
  }, [auth, dateFrom, dateTo, debouncedQ, leaveType, ownOnly, page, pageSize, status])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const columns = useMemo<ColumnDef<LeaveRequest, unknown>[]>(
    () => [
      {
        id: 'employee',
        header: 'Employee',
        cell: ({ row }) => (
          <div className="grid gap-0.5">
            <span className="font-medium">{row.original.employeeName || '—'}</span>
            <span className="text-xs text-muted-foreground">{row.original.employeeNumber}</span>
          </div>
        ),
      },
      {
        accessorKey: 'leaveType',
        header: 'Type',
        cell: ({ row }) => row.original.leaveType.replaceAll('_', ' '),
      },
      {
        id: 'dates',
        header: 'Dates',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {formatDate(row.original.startDate)} → {formatDate(row.original.endDate)}
          </span>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => (
          <span className="line-clamp-2 max-w-[240px] text-muted-foreground">{row.original.reason}</span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'attachment',
        header: 'File',
        cell: ({ row }) =>
          row.original.fileId ? (
            <span className="text-xs text-muted-foreground">Attached</span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction to={`/leaves/${row.original.id}`} label={`View leave ${row.original.id}`} />
          </TableActions>
        ),
      },
    ],
    [],
  )

  if (loading && rows.length === 0) return <LoadingState />
  if (error && rows.length === 0) {
    return (
      <ErrorState title="Leave requests unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title={ownOnly ? 'My leave requests' : 'Leave requests'}
        subtitle="Submit leave with a reason and optional document. Managers can accept or reject."
      >
        <Can any={LEAVE_REQUEST_ANY}>
          <Link to="/leaves/new">
            <Button type="button">Request leave</Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Requests">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Search employee or reason…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setStatus('')
            setLeaveType('')
            setDateFrom('')
            setDateTo('')
          }}
        >
          <FilterSelect
            value={status}
            onValueChange={setStatus}
            options={[...LEAVE_STATUS_OPTIONS]}
            placeholder="Status"
            aria-label="Status"
          />
          <FilterSelect
            value={leaveType}
            onValueChange={setLeaveType}
            options={[...LEAVE_TYPE_OPTIONS]}
            placeholder="Type"
            aria-label="Type"
          />
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-8 w-auto"
            aria-label="From date"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-8 w-auto"
            aria-label="To date"
          />
        </FilterToolbar>

        <DataTable columns={columns} data={rows} />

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
      </SectionCard>
    </div>
  )
}
