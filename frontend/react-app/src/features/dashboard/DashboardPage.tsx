import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, KeyRound, Mail, Shield, Users } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { SecurityOverview } from '../../core/api/page.types'
import { Button, LoadingState, PageHeader } from '../../shared/ui'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { DetailList } from '@/shared/components/DetailList'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { securityApi } from '../security/security.api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const ADMIN_LINKS = [
  { perm: 'ORG_READ', to: '/organisation', label: 'Organisation', description: 'Company profile' },
  { perm: 'WAREHOUSE_READ', to: '/warehouses', label: 'Warehouses', description: 'Sites and facilities' },
  { perm: 'DEPARTMENT_READ', to: '/departments', label: 'Departments', description: 'Operational units' },
  { perm: 'POSITION_READ', to: '/positions', label: 'Positions', description: 'Job / work postes' },
  { perm: 'EMPLOYEE_READ', to: '/employees', label: 'Employees', description: 'HR records' },
  { perm: 'USER_READ', to: '/users', label: 'Users', description: 'Directory and invites' },
  { perm: 'ROLE_READ', to: '/roles', label: 'Roles', description: 'Access bundles' },
  { perm: 'PERMISSION_READ', to: '/permissions', label: 'Permissions', description: 'Capability catalog' },
  { perm: 'AUDIT_READ', to: '/audit', label: 'Activity', description: 'Security event log' },
] as const

export function DashboardPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const [loading, setLoading] = useState(true)
  const [overview, setOverview] = useState<SecurityOverview | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const data = await securityApi.overview()
        if (!cancelled) setOverview(data)
      } catch {
        if (!cancelled) setOverview(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const user = auth.user
  const links = ADMIN_LINKS.filter((l) => perms.has(l.perm))

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Welcome back, ${auth.displayName || 'user'}`} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Account status"
              value={user?.status?.replace(/_/g, ' ') ?? '—'}
              hint={user?.email}
              icon={Users}
            />
            <KpiCard
              label="MFA"
              value={user?.mfaEnabled ? 'Enabled' : 'Off'}
              hint={`${user?.permissions.length ?? 0} permissions`}
              icon={Shield}
            />
            <KpiCard
              label="Active sessions"
              value={overview?.activeSessionCount ?? '—'}
              hint="Across all devices"
              icon={KeyRound}
            />
            <KpiCard
              label="Email verified"
              value={overview?.emailVerified ? 'Yes' : 'No'}
              hint={overview?.pendingEmail ? `Pending: ${overview.pendingEmail}` : undefined}
              icon={Mail}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard
              title="Your account"
              description="Overview of your profile and access."
              footer={
                <div className="flex flex-wrap gap-2">
                  <Link to="/profile">
                    <Button variant="secondary">Profile</Button>
                  </Link>
                  <Link to="/settings/mfa">
                    <Button variant="secondary">MFA</Button>
                  </Link>
                </div>
              }
            >
              {user ? (
                <DetailList
                  items={[
                    { label: 'Email', value: user.email },
                    {
                      label: 'Status',
                      value: <StatusBadge status={user.status.replace(/_/g, ' ')} />,
                    },
                    { label: 'MFA', value: user.mfaEnabled ? 'Enabled' : 'Off' },
                    { label: 'Roles', value: user.roles.join(', ') || '—' },
                    { label: 'Permissions', value: user.permissions.length },
                  ]}
                />
              ) : null}
            </SectionCard>

            <SectionCard
              title="Security overview"
              description="Current security status for your account."
            >
              {overview ? (
                <DetailList
                  items={[
                    { label: 'Email verified', value: overview.emailVerified ? 'Yes' : 'No' },
                    { label: 'Pending email', value: overview.pendingEmail || '—' },
                    { label: 'Active sessions', value: overview.activeSessionCount },
                    {
                      label: 'Must change password',
                      value: overview.mustChangePassword ? 'Yes' : 'No',
                    },
                  ]}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Could not load security overview.</p>
              )}
            </SectionCard>
          </div>

          {links.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {links.map((item) => (
                <Link key={item.to} to={item.to} className="group">
                  <Card className="h-full shadow-none transition-colors group-hover:bg-muted/40">
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                      <div className="space-y-1">
                        <CardTitle className="text-base">{item.label}</CardTitle>
                        <CardDescription>{item.description}</CardDescription>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </CardHeader>
                    <CardContent />
                  </Card>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </>
  )
}
