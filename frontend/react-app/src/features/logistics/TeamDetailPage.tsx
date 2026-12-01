import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { employeesApi } from '../hr/employees.api'
import { logisticsTeamsApi, type LogisticsTeam } from './logistics.api'
import { LogisticsPermissions } from './logistics.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'

export function TeamDetailPage() {
  const { teamId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const [team, setTeam] = useState<LogisticsTeam | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [employeeId, setEmployeeId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!teamId) return
    setLoading(true)
    setError(null)
    try {
      const t = await logisticsTeamsApi.get(teamId)
      setTeam(t)
      let empRows = (
        await employeesApi.list({
          size: 100,
          status: 'ACTIVE',
          warehouseId: t.warehouseId || undefined,
        })
      ).content
      if (empRows.length === 0) {
        empRows = (await employeesApi.list({ size: 200, status: 'ACTIVE' })).content
      }
      setEmployees(empRows)
      if (!employeeId && empRows[0]) setEmployeeId(empRows[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load team'))
    } finally {
      setLoading(false)
    }
  }, [auth, employeeId, teamId])

  useEffect(() => {
    void load()
  }, [load])

  async function addMember(event: FormEvent) {
    event.preventDefault()
    if (!teamId || !employeeId) return
    setBusy(true)
    try {
      await logisticsTeamsApi.addMember(teamId, employeeId)
      toast.success('Member added')
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Add member failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !team) {
    return (
      <ErrorState title="Team unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const memberIds = new Set(team.members.map((m) => m.employeeId))

  return (
    <div className="grid gap-6">
      <BackNav to="/logistics/teams" label="Teams" />
      <PageHeader
        title={`${team.code} · ${team.name}`}
        subtitle="Add warehouse employees to this logistics team, then assign the team on a request."
      >
        <Badge variant="outline">{team.active ? 'Active' : 'Inactive'}</Badge>
      </PageHeader>
      <SectionCard
        title="Team members"
        description="Pick an employee and click Add member."
      >
        <Can permission={LogisticsPermissions.TEAM_MANAGE}>
          <form onSubmit={addMember} className="mb-4 flex flex-wrap items-end gap-3">
            <Field label="Employee" htmlFor="tm-emp">
              <Select
                id="tm-emp"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                options={employees
                  .filter((e) => !memberIds.has(e.id))
                  .map((e) => ({
                    value: e.id,
                    label: `${e.employeeNumber} — ${e.firstName} ${e.lastName}`,
                  }))}
              />
            </Field>
            <Button type="submit" loading={busy}>
              Add member
            </Button>
          </form>
        </Can>
        {team.members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet.</p>
        ) : (
          <ul className="grid gap-2">
            {team.members.map((m) => {
              const emp = employees.find((e) => e.id === m.employeeId)
              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span>
                    {emp
                      ? `${emp.employeeNumber} — ${emp.firstName} ${emp.lastName}`
                      : m.employeeId}
                  </span>
                  <Can permission={LogisticsPermissions.TEAM_MANAGE}>
                    <Button
                      type="button"
                      variant="secondary"
                      loading={busy}
                      onClick={() => {
                        void (async () => {
                          setBusy(true)
                          try {
                            await logisticsTeamsApi.removeMember(team.id, m.employeeId)
                            toast.success('Removed')
                            await load()
                          } catch (err) {
                            toast.danger(auth.problemMessage(err, 'Remove failed'))
                          } finally {
                            setBusy(false)
                          }
                        })()
                      }}
                    >
                      Remove
                    </Button>
                  </Can>
                </li>
              )
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}
