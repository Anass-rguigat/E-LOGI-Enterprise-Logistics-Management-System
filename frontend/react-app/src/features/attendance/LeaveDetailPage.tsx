import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { LeaveRequest } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Textarea,
  useToast,
} from '../../shared/ui'
import { leavesApi } from './leave.api'
import { LeavePermissions } from './leave.permissions'
import { formatDate, formatDateTime } from './attendance.format'
import { BackNav } from '@/shared/components/BackNav'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { SectionCard } from '@/shared/components/SectionCard'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'

export function LeaveDetailPage() {
  const { leaveId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [leave, setLeave] = useState<LeaveRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [reviewerComment, setReviewerComment] = useState('')
  const [rejectOpen, setRejectOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)

  const load = useCallback(async () => {
    if (!leaveId) return
    setLoading(true)
    setError(null)
    try {
      setLeave(await leavesApi.get(leaveId))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load leave request'))
    } finally {
      setLoading(false)
    }
  }, [auth, leaveId])

  useEffect(() => {
    void load()
  }, [load])

  async function approve() {
    if (!leaveId) return
    setBusy(true)
    try {
      const updated = await leavesApi.approve(leaveId, reviewerComment.trim() || undefined)
      setLeave(updated)
      toast.success('Leave approved')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Approve failed'))
    } finally {
      setBusy(false)
    }
  }

  async function reject() {
    if (!leaveId) return
    if (!reviewerComment.trim()) {
      toast.danger('A comment is required to reject')
      return
    }
    setBusy(true)
    try {
      const updated = await leavesApi.reject(leaveId, reviewerComment.trim())
      setLeave(updated)
      setRejectOpen(false)
      toast.success('Leave rejected')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Reject failed'))
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!leaveId) return
    setBusy(true)
    try {
      const updated = await leavesApi.cancel(leaveId)
      setLeave(updated)
      setCancelOpen(false)
      toast.success('Leave cancelled')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Cancel failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !leave) {
    return (
      <ErrorState title="Leave request unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const pending = leave.status === 'PENDING'

  return (
    <div className="grid gap-6">
      <BackNav to="/leaves" label="Leave requests" />
      <PageHeader
        title={leave.employeeName || 'Leave request'}
        subtitle={`${leave.leaveType.replaceAll('_', ' ')} · ${formatDate(leave.startDate)} → ${formatDate(leave.endDate)}`}
      >
        <StatusBadge status={leave.status} />
      </PageHeader>

      <SectionCard title="Details">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Employee</dt>
            <dd className="font-medium">
              {leave.employeeName}{' '}
              <span className="text-muted-foreground">({leave.employeeNumber})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Type</dt>
            <dd>{leave.leaveType.replaceAll('_', ' ')}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Period</dt>
            <dd>
              {formatDate(leave.startDate)} → {formatDate(leave.endDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Submitted</dt>
            <dd>{formatDateTime(leave.createdAt)}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Reason</dt>
            <dd className="whitespace-pre-wrap">{leave.reason}</dd>
          </div>
          {leave.reviewerComment ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Reviewer comment</dt>
              <dd className="whitespace-pre-wrap">{leave.reviewerComment}</dd>
            </div>
          ) : null}
          {leave.fileUrl ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Attachment</dt>
              <dd>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    void leavesApi.download(
                      leave.fileUrl!,
                      leave.originalFilename || 'leave-attachment',
                    )
                  }
                >
                  Download {leave.originalFilename || 'file'}
                </Button>
              </dd>
            </div>
          ) : null}
        </dl>
      </SectionCard>

      {pending ? (
        <SectionCard title="Decision">
          <div className="grid gap-4">
            <Can permission={LeavePermissions.APPROVE}>
              <Field label="Reviewer comment" htmlFor="leave-review" hint="Required when rejecting">
                <Textarea
                  id="leave-review"
                  value={reviewerComment}
                  onChange={(e) => setReviewerComment(e.target.value)}
                  rows={3}
                  placeholder="Optional note on approve; required on reject"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="button" loading={busy} onClick={() => void approve()}>
                  Accept
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setRejectOpen(true)}
                >
                  Reject
                </Button>
              </div>
            </Can>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setCancelOpen(true)}
              >
                Cancel request
              </Button>
              <Button type="button" variant="secondary" onClick={() => void navigate('/leaves')}>
                Back to list
              </Button>
            </div>
          </div>
        </SectionCard>
      ) : null}

      <ConfirmDialog
        open={rejectOpen}
        title="Reject leave request?"
        description="The employee will see your reviewer comment."
        confirmLabel="Reject"
        danger
        confirmLoading={busy}
        onConfirm={() => void reject()}
        onCancel={() => setRejectOpen(false)}
      />
      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this leave request?"
        description="Pending requests can be cancelled. This cannot be undone."
        confirmLabel="Cancel request"
        danger
        confirmLoading={busy}
        onConfirm={() => void cancel()}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  )
}
