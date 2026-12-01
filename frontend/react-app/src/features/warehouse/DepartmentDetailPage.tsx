import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Department, JobPosition } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, useToast } from '../../shared/ui'
import { departmentsApi, positionsApi } from './warehouse.api'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { DataTable } from '@/shared/components/DataTable'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function DepartmentDetailPage() {
  const { departmentId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [department, setDepartment] = useState<Department | null>(null)
  const [positions, setPositions] = useState<JobPosition[]>([])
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
        const [d, pos] = await Promise.all([
          departmentsApi.get(departmentId),
          positionsApi.list(departmentId, { size: 100 }),
        ])
        setDepartment(d)
        setPositions(pos.content)
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load department'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [auth, departmentId],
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
      const whId = department?.warehouseId
      await departmentsApi.remove(departmentId)
      toast.success('Department deleted')
      void navigate(whId ? `/warehouses/${whId}` : '/warehouses')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteOpen(false)
    } finally {
      setBusy(false)
    }
  }

  const posColumns = useMemo<ColumnDef<JobPosition, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.code}</code>
        ),
      },
      { accessorKey: 'name', header: 'Name' },
      {
        accessorKey: 'jobFamily',
        header: 'Family',
        cell: ({ row }) => <Badge variant="outline">{row.original.jobFamily}</Badge>,
      },
      {
        accessorKey: 'seniorityLevel',
        header: 'Seniority',
        cell: ({ row }) => row.original.seniorityLevel,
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

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Department unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!department) return null

  return (
    <div className="grid gap-6">
      <BackNav to={`/warehouses/${department.warehouseId}`} label="Warehouse" />

      <EntityHeader
        title={department.name}
        description={<code className="text-xs">{department.code}</code>}
        badges={
          <>
            <StatusBadge status={department.status} />
            <Badge variant="outline">{department.functionType}</Badge>
          </>
        }
        actions={
          <>
            {perms.has('DEPARTMENT_UPDATE') ? (
              <Link to={`/departments/${department.id}/edit`}>
                <Button type="button">Edit</Button>
              </Link>
            ) : null}
            {perms.has('DEPARTMENT_DELETE') ? (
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
            { label: 'Floor / zone', value: department.floorZone || '—' },
            { label: 'Cost center', value: department.costCenter || '—' },
            { label: 'Manager title', value: department.managerTitle || '—' },
            { label: 'Headcount target', value: department.headcountTarget ?? '—' },
            { label: 'Notes', value: department.notes || '—', fullWidth: true },
          ]}
        />
      </SectionCard>

      <SectionCard
        title="Job positions"
        description="Work postes assigned to this department."
        headerAction={
          perms.has('POSITION_CREATE') ? (
            <Link to={`/departments/${department.id}/positions/new`}>
              <Button type="button" variant="secondary">
                Add position
              </Button>
            </Link>
          ) : null
        }
      >
        <DataTable
          columns={posColumns}
          data={positions}
          emptyTitle="No positions"
          emptyMessage="Add job positions such as picker, packer, or supervisor."
        />
      </SectionCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete department?"
        description="This fails if job positions still exist."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
