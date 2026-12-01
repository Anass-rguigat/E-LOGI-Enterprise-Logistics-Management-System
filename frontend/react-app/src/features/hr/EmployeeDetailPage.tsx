import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Employee, Role } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, useToast } from '../../shared/ui'
import { employeesApi } from './employees.api'
import { rolesApi } from '../roles/roles.api'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { AuthenticatedImage } from '@/shared/components/AuthenticatedImage'
import { FileUploadField } from '@/shared/components/FileUploadField'
import { ChoiceCard, ChoiceGrid } from '@/shared/components/ChoiceCard'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function EmployeeDetailPage() {
  const { employeeId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [provisionOpen, setProvisionOpen] = useState(false)
  const [roles, setRoles] = useState<Role[]>([])
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set())
  const [provisioning, setProvisioning] = useState(false)

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const e = await employeesApi.get(employeeId)
        setEmployee(e)
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load employee'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [auth, employeeId],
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
      await employeesApi.remove(employeeId)
      toast.success('Employee deleted')
      void navigate('/employees')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteOpen(false)
    } finally {
      setBusy(false)
    }
  }

  async function uploadPhoto(file: File) {
    setUploadingPhoto(true)
    try {
      const updated = await employeesApi.uploadPhoto(employeeId, file)
      setEmployee(updated)
      toast.success('Photo uploaded')
    } catch (err) {
      throw new Error(auth.problemMessage(err, 'Photo upload failed'))
    } finally {
      setUploadingPhoto(false)
    }
  }

  async function clearPhoto() {
    setUploadingPhoto(true)
    try {
      await employeesApi.clearPhoto(employeeId)
      await reload(true)
      toast.success('Photo removed')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not remove photo'))
    } finally {
      setUploadingPhoto(false)
    }
  }

  async function openProvision() {
    setProvisionOpen(true)
    try {
      const list = await rolesApi.list()
      setRoles(list.filter((r) => r.code !== 'SUPER_ADMIN'))
    } catch {
      setRoles([])
    }
  }

  async function provisionUser() {
    setProvisioning(true)
    try {
      const user = await employeesApi.provisionUser(employeeId, [...selectedRoles])
      toast.success('Invitation sent — user linked to employee')
      setProvisionOpen(false)
      void navigate(`/users/${user.id}`)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not invite user'))
    } finally {
      setProvisioning(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Employee unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!employee) return null

  return (
    <div className="grid gap-6">
      <BackNav to="/employees" label="Employees" />

      <EntityHeader
        title={`${employee.firstName} ${employee.lastName}`}
        description={<code className="text-xs">{employee.employeeNumber}</code>}
        badges={
          <>
            <StatusBadge status={employee.employmentStatus} />
            {employee.userLinked ? (
              <Badge variant="secondary">User linked</Badge>
            ) : (
              <Badge variant="outline">No login</Badge>
            )}
          </>
        }
        actions={
          <>
            {perms.has('EMPLOYEE_UPDATE') ? (
              <Link to={`/employees/${employee.id}/edit`}>
                <Button type="button">Edit</Button>
              </Link>
            ) : null}
            {!employee.userLinked &&
            perms.has('EMPLOYEE_PROVISION_USER') &&
            perms.has('USER_CREATE') ? (
              <Button type="button" variant="secondary" onClick={() => void openProvision()}>
                Invite as user
              </Button>
            ) : null}
            {employee.userLinked && employee.userId && perms.has('USER_READ') ? (
              <Link to={`/users/${employee.userId}`}>
                <Button type="button" variant="secondary">
                  Open user
                </Button>
              </Link>
            ) : null}
            {perms.has('EMPLOYEE_DELETE') ? (
              <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            ) : null}
          </>
        }
      />

      <SectionCard title="Photo">
        <div className="flex flex-wrap items-start gap-6">
          <AuthenticatedImage
            src={employee.photoUrl}
            alt={`${employee.firstName} photo`}
            className="h-24 w-24 rounded-md border border-border object-cover"
            fallback={
              <div className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                No photo
              </div>
            }
          />
          {perms.has('EMPLOYEE_UPDATE') ? (
            <FileUploadField
              accept="image/png,image/jpeg,image/webp,image/gif"
              label="Upload photo"
              uploading={uploadingPhoto}
              hint="PNG, JPEG, WebP, or GIF."
              onSelect={uploadPhoto}
              onClear={employee.photoUrl ? clearPhoto : undefined}
            />
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="Identity & contact">
        <DetailList
          items={[
            { label: 'Email', value: employee.email },
            { label: 'Personal email', value: employee.personalEmail || '—' },
            { label: 'Phone', value: employee.phone || '—' },
            { label: 'Mobile', value: employee.mobile || '—' },
            { label: 'Gender', value: employee.gender },
            { label: 'Date of birth', value: employee.dateOfBirth || '—' },
            { label: 'National ID', value: employee.nationalId || '—' },
            { label: 'Nationality', value: employee.nationality || '—' },
          ]}
        />
      </SectionCard>

      <SectionCard title="Address">
        <DetailList
          items={[
            {
              label: 'Street',
              value: [employee.addressLine1, employee.addressLine2].filter(Boolean).join(', ') || '—',
              fullWidth: true,
            },
            { label: 'Country', value: employee.countryCode || '—' },
            { label: 'Region', value: employee.region || '—' },
            { label: 'City', value: employee.city || '—' },
            { label: 'Postal code', value: employee.postalCode || '—' },
          ]}
        />
      </SectionCard>

      <SectionCard title="Employment">
        <DetailList
          items={[
            {
              label: 'Warehouse',
              value: employee.warehouseCode
                ? `${employee.warehouseCode} — ${employee.warehouseName ?? ''}`
                : '—',
            },
            {
              label: 'Department',
              value: employee.departmentCode
                ? `${employee.departmentCode} — ${employee.departmentName ?? ''}`
                : '—',
            },
            {
              label: 'Position',
              value: employee.positionCode
                ? `${employee.positionCode} — ${employee.positionName ?? ''}`
                : '—',
            },
            { label: 'Contract', value: employee.contractType },
            { label: 'Shift', value: employee.shiftPattern },
            { label: 'Notes', value: employee.notes || '—', fullWidth: true },
          ]}
        />
      </SectionCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete employee?"
        description="Soft-deletes the HR record. Linked user is not deleted."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />

      <ConfirmDialog
        open={provisionOpen}
        title="Invite as user?"
        description={
          <div className="grid gap-3">
            <p>Creates a login account from this employee and sends an invitation email.</p>
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Optional roles</p>
              <ChoiceGrid>
                {roles.map((role) => (
                  <ChoiceCard
                    key={role.code}
                    id={`prov-role-${role.code}`}
                    title={role.name}
                    description={role.code}
                    checked={selectedRoles.has(role.code)}
                    onChange={() =>
                      setSelectedRoles((prev) => {
                        const next = new Set(prev)
                        if (next.has(role.code)) next.delete(role.code)
                        else next.add(role.code)
                        return next
                      })
                    }
                  />
                ))}
              </ChoiceGrid>
            </div>
          </div>
        }
        confirmLabel="Send invite"
        confirmLoading={provisioning}
        onConfirm={() => void provisionUser()}
        onCancel={() => setProvisionOpen(false)}
      />
    </div>
  )
}
