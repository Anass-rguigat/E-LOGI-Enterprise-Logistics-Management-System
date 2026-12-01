import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { AttendanceRecord } from '../../core/api/page.types'
import { AttendancePermissions } from './attendance.permissions'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  useToast,
} from '../../shared/ui'
import { attendanceApi } from './attendance.api'
import { formatDate, formatDateTime, formatMinutes } from './attendance.format'
import { SectionCard } from '@/shared/components/SectionCard'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { DetailList } from '@/shared/components/DetailList'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

/** Employee-only check-in / check-out and personal history. */
export function MyAttendancePage() {
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()

  const [today, setToday] = useState<AttendanceRecord | null>(null)
  const [rows, setRows] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  const loadToday = useCallback(
    async (silent = false) => {
      if (!silent) setError(null)
      try {
        const record = await attendanceApi.myToday()
        setToday(record)
        if (!silent) setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, "Failed to load today's attendance"))
      }
    },
    [auth],
  )

  const loadHistory = useCallback(async () => {
    if (!perms.has(AttendancePermissions.READ_OWN)) {
      setRows([])
      setHistoryLoading(false)
      return
    }
    setHistoryLoading(true)
    try {
      const result = await attendanceApi.myHistory({ page, size: pageSize })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load attendance history'))
      setRows([])
    } finally {
      setHistoryLoading(false)
    }
  }, [auth, page, pageSize, perms, toast])

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      await Promise.all([loadToday(silent), loadHistory()])
      if (!silent) setLoading(false)
    },
    [loadHistory, loadToday],
  )

  useEffect(() => {
    void (async () => {
      setLoading(true)
      await loadToday(false)
      setLoading(false)
    })()
  }, [loadToday])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  useAutoReload(
    useCallback(() => {
      void reload(true)
    }, [reload]),
  )

  const canCheckIn =
    perms.has(AttendancePermissions.CHECK_IN) && (!today || !today.checkInAt)
  const canCheckOut =
    perms.has(AttendancePermissions.CHECK_OUT) &&
    Boolean(today?.checkInAt) &&
    !today?.checkOutAt

  async function doCheckIn() {
    setBusy(true)
    try {
      const record = await attendanceApi.checkIn()
      setToday(record)
      toast.success('Checked in')
      await loadHistory()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Check-in failed'))
    } finally {
      setBusy(false)
    }
  }

  async function doCheckOut() {
    setBusy(true)
    try {
      const record = await attendanceApi.checkOut()
      setToday(record)
      toast.success('Checked out')
      await loadHistory()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Check-out failed'))
    } finally {
      setBusy(false)
    }
  }

  const columns = useMemo<ColumnDef<AttendanceRecord, unknown>[]>(
    () => [
      {
        accessorKey: 'attendanceDate',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.attendanceDate),
      },
      {
        id: 'times',
        header: 'Check-in / out',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDateTime(row.original.checkInAt)} → {formatDateTime(row.original.checkOutAt)}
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
    ],
    [],
  )

  if (loading && !today && !error) return <LoadingState />

  return (
    <div className="grid gap-6">
      <PageHeader
        title="My attendance"
        subtitle="Check in and check out for your own shifts. This is separate from manual attendance entry."
      />

      {error ? (
        <ErrorState title="Attendance unavailable" message={error}>
          <Button variant="secondary" type="button" onClick={() => void reload(false)}>
            Retry
          </Button>
        </ErrorState>
      ) : (
        <SectionCard
          title="Today"
          description={today ? formatDate(today.attendanceDate) : 'No attendance record yet'}
          footer={
            <div className="flex flex-wrap gap-2">
              <Can permission={AttendancePermissions.CHECK_IN}>
                {canCheckIn ? (
                  <Button type="button" loading={busy} onClick={() => void doCheckIn()}>
                    Check in
                  </Button>
                ) : null}
              </Can>
              <Can permission={AttendancePermissions.CHECK_OUT}>
                {canCheckOut ? (
                  <Button type="button" loading={busy} onClick={() => void doCheckOut()}>
                    Check out
                  </Button>
                ) : null}
              </Can>
            </div>
          }
        >
          {today ? (
            <DetailList
              items={[
                { label: 'Shift', value: today.shiftName || today.shiftCode || '—' },
                { label: 'Check-in', value: formatDateTime(today.checkInAt) },
                { label: 'Check-out', value: formatDateTime(today.checkOutAt) },
                { label: 'Worked', value: formatMinutes(today.workedMinutes) },
                {
                  label: 'Status',
                  value: <StatusBadge status={today.attendanceStatus} />,
                },
              ]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              You have not checked in today.
              {canCheckIn ? ' Use the button below to start your day.' : ''}
            </p>
          )}
        </SectionCard>
      )}

      <Can permission={AttendancePermissions.READ_OWN}>
        <SectionCard title="History" description="Your past attendance records.">
          {historyLoading ? (
            <LoadingState />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={rows}
                emptyTitle="No history"
                emptyMessage="Attendance records will appear here after you check in."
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
      </Can>
    </div>
  )
}
