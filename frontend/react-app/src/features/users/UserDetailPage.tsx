import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { AdminUser } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState } from '../../shared/ui'
import { usersApi } from './users.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { DetailList } from '@/shared/components/DetailList'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { EntityAvatar, EntityHeader } from '@/shared/components/EntityHeader'
import { Badge } from '@/components/ui/badge'

function initials(user: AdminUser): string {
  const a = (user.firstName || '').trim()
  const b = (user.lastName || '').trim()
  if (a && b) return (a[0] + b[0]).toUpperCase()
  return (user.email || '?').slice(0, 2).toUpperCase()
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

export function UserDetailPage() {
  const { userId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loginEnabled = !!user && user.status === 'ACTIVE' && user.emailVerified

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setUser(await usersApi.get(userId))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load user'))
    } finally {
      setLoading(false)
    }
  }, [auth, userId])

  useEffect(() => {
    void reload()
  }, [reload])

  return (
    <div className="grid w-full gap-6">
      <BackNav to="/users" label="Users" />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState title="User not available" message={error}>
          <Button variant="secondary" type="button" onClick={() => void reload()}>
            Retry
          </Button>
        </ErrorState>
      ) : user ? (
        <>
          <EntityHeader
            avatar={<EntityAvatar>{initials(user)}</EntityAvatar>}
            title={`${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email}
            description={user.email}
            badges={
              <>
                <Badge variant={loginEnabled ? 'success' : 'destructive'}>
                  {loginEnabled ? 'Can sign in' : 'Cannot sign in'}
                </Badge>
                <StatusBadge status={user.status.replace(/_/g, ' ')} />
                <Badge variant={user.emailVerified ? 'success' : 'warning'}>
                  {user.emailVerified ? 'Email verified' : 'Email not verified'}
                </Badge>
                {user.systemAccount ? <Badge variant="outline">System account</Badge> : null}
              </>
            }
            actions={
              perms.has('USER_UPDATE') ? (
                <Link to={`/users/${user.id}/edit`}>
                  <Button type="button">Edit user</Button>
                </Link>
              ) : null
            }
          />

          <SectionCard title="Account information" description="Core identity and account status.">
            <DetailList
              items={[
                { label: 'Email', value: user.email },
                { label: 'Pending email', value: user.pendingEmail || '—' },
                { label: 'First name', value: user.firstName || '—' },
                { label: 'Last name', value: user.lastName || '—' },
                { label: 'Phone', value: user.phone || '—' },
                { label: 'Linked employee', value: user.employeeId || '—' },
                { label: 'Status', value: <StatusBadge status={user.status.replace(/_/g, ' ')} /> },
                { label: 'Login', value: loginEnabled ? 'Enabled' : 'Disabled' },
                { label: 'Must change password', value: user.mustChangePassword ? 'Yes' : 'No' },
                { label: 'Created', value: formatDate(user.createdAt) },
                { label: 'Updated', value: formatDate(user.updatedAt) },
              ]}
            />
          </SectionCard>

          <SectionCard title="Location" description="Account location details.">
            <DetailList
              items={[
                { label: 'Country', value: user.country || '—' },
                { label: 'Region', value: user.region || '—' },
                { label: 'City', value: user.city || '—' },
                { label: 'Postal code', value: user.postalCode || '—' },
                { label: 'Timezone', value: user.timezone || '—' },
                { label: 'About', value: user.bio || '—' },
              ]}
            />
          </SectionCard>

          <SectionCard title="Roles" description="Authorization assigned to this user.">
            {user.roles.length ? (
              <div className="flex flex-wrap gap-2">
                {user.roles.map((role) => (
                  <Badge key={role} variant="secondary">
                    {role}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No roles assigned</p>
            )}
          </SectionCard>
        </>
      ) : null}
    </div>
  )
}
