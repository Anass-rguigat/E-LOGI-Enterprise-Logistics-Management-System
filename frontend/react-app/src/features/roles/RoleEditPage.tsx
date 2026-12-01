import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { CatalogPermission, Role } from '../../core/api/page.types'
import {
  Button,
  Dialog,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  useToast,
} from '../../shared/ui'
import { permissionsApi } from '../permissions/permissions.api'
import { rolesApi } from './roles.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'
import { PermissionPicker } from '@/shared/components/PermissionPicker'
import { SectionCard } from '@/shared/components/SectionCard'

export function RoleEditPage() {
  const { roleCode: rawCode = '' } = useParams()
  const roleCode = decodeURIComponent(rawCode)
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [role, setRole] = useState<Role | null>(null)
  const [catalog, setCatalog] = useState<CatalogPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [permFilter, setPermFilter] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await rolesApi.get(roleCode)
      setRole(r)
      setName(r.name)
      setDescription(r.description ?? '')
      setSelected(new Set(r.permissionCodes))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load role'))
    } finally {
      setLoading(false)
    }
  }, [auth, roleCode])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    if (!perms.has('PERMISSION_READ')) return
    void permissionsApi
      .list()
      .then(setCatalog)
      .catch(() => setCatalog([]))
  }, [perms])

  const modules = useMemo(() => {
    const needle = permFilter.trim().toLowerCase()
    const groups = new Map<string, CatalogPermission[]>()
    for (const p of catalog) {
      if (
        needle &&
        !p.code.toLowerCase().includes(needle) &&
        !(p.description || '').toLowerCase().includes(needle) &&
        !p.module.toLowerCase().includes(needle)
      ) {
        continue
      }
      const list = groups.get(p.module) ?? []
      list.push(p)
      groups.set(p.module, list)
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [catalog, permFilter])

  function toggle(codeValue: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(codeValue)) next.delete(codeValue)
      else next.add(codeValue)
      return next
    })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!role) return
    setSaving(true)
    setFormError('')
    try {
      if (perms.has('ROLE_UPDATE') && !role.systemRole) {
        await rolesApi.update(roleCode, { name, description })
      }

      if (perms.has('ROLE_ASSIGN_PERMISSION') && !role.systemRole) {
        const current = new Set(role.permissionCodes)
        for (const code of selected) {
          if (!current.has(code)) await rolesApi.attachPermission(roleCode, code)
        }
        for (const code of current) {
          if (!selected.has(code)) await rolesApi.detachPermission(roleCode, code)
        }
      }

      toast.success('Role updated')
      await reload()
      void navigate(`/roles/${encodeURIComponent(roleCode)}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not save role'))
    } finally {
      setSaving(false)
    }
  }

  async function deleteRole() {
    setBusy(true)
    try {
      await rolesApi.delete(roleCode)
      toast.success('Role deleted')
      await navigate('/roles')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed — role may still be assigned to users'))
      setDeleteOpen(false)
    } finally {
      setBusy(false)
    }
  }

  const metaDisabled = !!role?.systemRole || !perms.has('ROLE_UPDATE')
  const permsDisabled = !!role?.systemRole || !perms.has('ROLE_ASSIGN_PERMISSION')

  return (
    <div className="grid w-full gap-6">
      <BackNav to={`/roles/${encodeURIComponent(roleCode)}`} label="Back to details" />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState title="Role not available" message={error}>
          <Button variant="secondary" type="button" onClick={() => void reload()}>
            Retry
          </Button>
        </ErrorState>
      ) : role ? (
        <>
          <PageHeader title={`Edit ${role.name}`} subtitle={role.code}>
            {perms.has('ROLE_DELETE') && !role.systemRole ? (
              <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                Delete role
              </Button>
            ) : null}
          </PageHeader>

          {role.systemRole ? (
            <SectionCard title="System role">
              <p className="text-sm text-muted-foreground">
                System roles are immutable. You can review permissions but cannot change them here.
              </p>
            </SectionCard>
          ) : null}

          <FormPage onSubmit={save}>
            <FormSection
              title="Basics"
              description="Update the display name and description."
            >
              <FormGrid>
                <Field label="Code" htmlFor="re-code">
                  <Input id="re-code" value={role.code} disabled readOnly />
                </Field>
                <Field label="Name" htmlFor="re-name" required>
                  <Input
                    id="re-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={metaDisabled}
                    required
                  />
                </Field>
                <FormGridFull>
                  <Field label="Description" htmlFor="re-desc">
                    <Input
                      id="re-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      disabled={metaDisabled}
                    />
                  </Field>
                </FormGridFull>
              </FormGrid>
            </FormSection>

            <FormSection
              title="Permissions"
              description={`${selected.size} selected. Tick boxes to grant access; holders update on the next request.`}
              footer={
                <FormActions error={formError}>
                  <Link to={`/roles/${encodeURIComponent(roleCode)}`}>
                    <Button variant="secondary" type="button">
                      Cancel
                    </Button>
                  </Link>
                  {!role.systemRole ? (
                    <Button type="submit" loading={saving}>
                      Save changes
                    </Button>
                  ) : null}
                </FormActions>
              }
            >
              <Field label="Filter permissions" htmlFor="re-perm-q">
                <Input
                  id="re-perm-q"
                  value={permFilter}
                  onChange={(e) => setPermFilter(e.target.value)}
                  placeholder="Search code, module, or description"
                  disabled={permsDisabled}
                />
              </Field>
              <fieldset disabled={permsDisabled} className="min-w-0 border-0 p-0">
                <PermissionPicker
                  modules={modules}
                  selected={selected}
                  onToggle={toggle}
                  idPrefix="re"
                />
              </fieldset>
            </FormSection>
          </FormPage>
        </>
      ) : null}

      <Dialog
        open={deleteOpen}
        title="Delete role?"
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void deleteRole()}
        onCancel={() => setDeleteOpen(false)}
      >
        This fails if any users still have the role. System roles cannot be deleted.
      </Dialog>
    </div>
  )
}
