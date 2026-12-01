import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { AttendanceRecord } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, useToast } from '../../shared/ui'
import { AttendancePermissions } from './attendance.permissions'
import { attendanceApi } from './attendance.api'
import { formatDate, formatDateTime, formatMinutes } from './attendance.format'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function AttendanceDetailPage() {
  const { attendanceId = '' } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [record, setRecord] = useState<AttendanceRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const data = await attendanceApi.get(attendanceId)
        setRecord(data)
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load attendance'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [attendanceId, auth],
  )

  useEffect(() => {
    void reload(false)
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload(true)
    }, [reload]),
  )

  async function confirmDelete() {
    setBusy(true)
    try {
      await attendanceApi.remove(attendanceId)
      toast.success('Attendance deleted')
      void navigate('/attendance/records')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteOpen(false)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Attendance unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!record) return null

  return (
    <div className="grid gap-6">
      <BackNav to="/attendance/records" label="Attendance records" />

      <EntityHeader
        title={record.employeeName || 'Attendance'}
        description={
          <span className="text-sm text-muted-foreground">
            {formatDate(record.attendanceDate)}
            {record.employeeNumber ? (
              <>
                {' · '}
                <code className="text-xs">{record.employeeNumber}</code>
              </>
            ) : null}
          </span>
        }
        badges={<StatusBadge status={record.attendanceStatus} />}
        actions={
          <>
            <Can permission={AttendancePermissions.UPDATE}>
              <Link to={`/attendance/${record.id}/edit`}>
                <Button type="button">Edit</Button>
              </Link>
            </Can>
            <Can permission={AttendancePermissions.DELETE}>
              <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            </Can>
          </>
        }
      />

      <SectionCard title="Timing">
        <DetailList
          items={[
            { label: 'Shift', value: record.shiftName || record.shiftCode || '—' },
            { label: 'Scheduled start', value: formatDateTime(record.scheduledStartAt) },
            { label: 'Scheduled end', value: formatDateTime(record.scheduledEndAt) },
            { label: 'Check-in', value: formatDateTime(record.checkInAt) },
            { label: 'Check-out', value: formatDateTime(record.checkOutAt) },
            { label: 'Break', value: formatMinutes(record.breakMinutes) },
            { label: 'Worked', value: formatMinutes(record.workedMinutes) },
            { label: 'Late', value: formatMinutes(record.lateMinutes) },
            { label: 'Early departure', value: formatMinutes(record.earlyDepartureMinutes) },
            { label: 'Overtime', value: formatMinutes(record.overtimeMinutes) },
          ]}
        />
      </SectionCard>

      <SectionCard title="Placement & source">
        <DetailList
          items={[
            { label: 'Warehouse', value: record.warehouseCode || '—' },
            { label: 'Department', value: record.departmentCode || '—' },
            { label: 'Source', value: record.source },
            { label: 'Notes', value: record.notes || '—' },
            { label: 'Manual reason', value: record.manualReason || '—' },
            { label: 'Created', value: formatDateTime(record.createdAt) },
            { label: 'Updated', value: formatDateTime(record.updatedAt) },
          ]}
        />
      </SectionCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete attendance?"
        description="This soft-deletes the attendance record."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
