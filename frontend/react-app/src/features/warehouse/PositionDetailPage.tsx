import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { JobPosition } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, useToast } from '../../shared/ui'
import { positionsApi } from './warehouse.api'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function PositionDetailPage() {
  const { positionId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [position, setPosition] = useState<JobPosition | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const p = await positionsApi.get(positionId)
        setPosition(p)
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load position'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [auth, positionId],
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
      const deptId = position?.departmentId
      await positionsApi.remove(positionId)
      toast.success('Position deleted')
      void navigate(deptId ? `/departments/${deptId}` : '/warehouses')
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
      <ErrorState title="Position unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!position) return null

  return (
    <div className="grid gap-6">
      <BackNav to={`/departments/${position.departmentId}`} label="Department" />

      <EntityHeader
        title={position.name}
        description={<code className="text-xs">{position.code}</code>}
        badges={
          <>
            <StatusBadge status={position.status} />
            <Badge variant="outline">{position.jobFamily}</Badge>
            <Badge variant="secondary">{position.seniorityLevel}</Badge>
          </>
        }
        actions={
          <>
            {perms.has('POSITION_UPDATE') ? (
              <Link to={`/positions/${position.id}/edit`}>
                <Button type="button">Edit</Button>
              </Link>
            ) : null}
            {perms.has('POSITION_DELETE') ? (
              <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            ) : null}
          </>
        }
      />

      <SectionCard title="Details">
        <DetailList
          items={[
            { label: 'Shift pattern', value: position.shiftPattern },
            { label: 'Headcount planned', value: position.headcountPlanned ?? '—' },
            { label: 'Supervisory', value: position.supervisory ? 'Yes' : 'No' },
            {
              label: 'Forklift certification',
              value: position.requiresForkliftCertification ? 'Required' : 'Not required',
            },
            {
              label: 'Hazmat training',
              value: position.requiresHazmatTraining ? 'Required' : 'Not required',
            },
            { label: 'Description', value: position.description || '—', fullWidth: true },
          ]}
        />
      </SectionCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete position?"
        description="This permanently removes the job position."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
