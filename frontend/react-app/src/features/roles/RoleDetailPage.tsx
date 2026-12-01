import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { CatalogPermission, Role } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState } from '../../shared/ui'
import { permissionsApi } from '../permissions/permissions.api'
import { rolesApi } from './roles.api'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

export function RoleDetailPage() {
  const { roleCode: rawCode = '' } = useParams()
  const roleCode = decodeURIComponent(rawCode)
  const auth = useAuth()
  const perms = usePermissions()

  const [role, setRole] = useState<Role | null>(null)
  const [catalog, setCatalog] = useState<CatalogPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRole(await rolesApi.get(roleCode))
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

  const permissionDetails = useMemo(() => {
    if (!role) return []
    const byCode = new Map(catalog.map((p) => [p.code, p]))
    return role.permissionCodes.map(
      (code) => byCode.get(code) ?? { code, module: '—', description: null },
    )
  }, [role, catalog])

  const canEdit = perms.has('ROLE_UPDATE') || perms.has('ROLE_ASSIGN_PERMISSION')

  return (
    <div className="grid w-full gap-6">
      <BackNav to="/roles" label="Roles" />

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
          <EntityHeader
            title={role.name}
            description={<code className="text-xs">{role.code}</code>}
            badges={
              <>
                <Badge variant={role.systemRole ? 'warning' : 'secondary'}>
                  {role.systemRole ? 'System role' : 'Custom role'}
                </Badge>
                <Badge variant="outline">{role.permissionCodes.length} permissions</Badge>
                <Badge variant="outline">{role.assignedUserCount} users</Badge>
              </>
            }
            actions={
              canEdit ? (
                <Link to={`/roles/${encodeURIComponent(role.code)}/edit`}>
                  <Button type="button">Edit role</Button>
                </Link>
              ) : null
            }
          />

          <SectionCard title="Role information" description="View role details. Use Edit to make changes.">
            <DetailList
              items={[
                { label: 'Code', value: <code className="text-xs">{role.code}</code> },
                { label: 'Name', value: role.name },
                { label: 'Description', value: role.description || '—', fullWidth: true },
                { label: 'Type', value: role.systemRole ? 'System' : 'Custom' },
                { label: 'Assigned users', value: role.assignedUserCount },
                { label: 'Created', value: formatDate(role.createdAt) },
              ]}
            />
          </SectionCard>

          <SectionCard title="Permissions" description="Capabilities granted by this role.">
            {!permissionDetails.length ? (
              <p className="text-sm text-muted-foreground">No permissions on this role</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {permissionDetails.map((p) => (
                  <Badge
                    key={p.code}
                    variant="outline"
                    title={p.description || undefined}
                    className="font-normal"
                  >
                    <code className="text-xs">{p.code}</code>
                    {p.module && p.module !== '—' ? (
                      <span className="ml-1 text-muted-foreground">· {p.module}</span>
                    ) : null}
                  </Badge>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      ) : null}
    </div>
  )
}
