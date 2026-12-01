import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee, Product, StorageLocation, Warehouse } from '../../core/api/page.types'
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
import { warehousesApi } from '../warehouse/warehouse.api'
import { warehouseStructureApi } from '../warehouse/location.api'
import { productsApi } from '../product/product.api'
import {
  logisticsRequestsApi,
  logisticsTeamsApi,
  type LogisticsRequest,
  type LogisticsTeam,
} from '../logistics/logistics.api'
import {
  employeeLabel,
  employeesForTeam,
  teamsForWarehouse,
} from '../logistics/logistics.helpers'
import { warehouseTasksApi, type WarehouseTask } from './task.api'
import { TaskPermissions } from './task.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function TaskDetailPage() {
  const { taskId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [doc, setDoc] = useState<WarehouseTask | null>(null)
  const [parentRequest, setParentRequest] = useState<LogisticsRequest | null>(null)
  const [product, setProduct] = useState<Product | null>(null)
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [teams, setTeams] = useState<LogisticsTeam[]>([])
  const [teamId, setTeamId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [employeeId, setEmployeeId] = useState('')
  const [assignError, setAssignError] = useState('')
  const [fromLocationId, setFromLocationId] = useState('')
  const [toLocationId, setToLocationId] = useState('')

  const load = useCallback(async () => {
    if (!taskId) return
    setLoading(true)
    setError(null)
    try {
      const t = await warehouseTasksApi.get(taskId)
      setDoc(t)
      setFromLocationId(t.fromLocationId || '')
      setToLocationId(t.toLocationId || '')
      const parent =
        t.documentType === 'LOGISTICS_REQUEST' && t.documentId
          ? await logisticsRequestsApi.get(t.documentId).catch(() => null)
          : null
      setParentRequest(parent)
      if (parent?.teamId) setTeamId(parent.teamId)

      const [wh, locs, empsAtWh, tms, prod] = await Promise.all([
        warehousesApi.get(t.warehouseId).catch(() => null),
        warehouseStructureApi.listLocationsByWarehouse(t.warehouseId).catch(() => [] as StorageLocation[]),
        employeesApi.list({ size: 200, warehouseId: t.warehouseId, status: 'ACTIVE' }),
        logisticsTeamsApi.list({ activeOnly: true }),
        t.productId ? productsApi.get(t.productId).catch(() => null) : Promise.resolve(null),
      ])
      setWarehouse(wh)
      setLocations(locs)
      setProduct(prod)
      let empRows = empsAtWh.content
      if (empRows.length === 0) {
        empRows = (await employeesApi.list({ size: 200, status: 'ACTIVE' })).content
      }
      // For logistics tasks, prefer crew from the parent request team / assignee.
      if (parent?.teamId) {
        const team = tms.find((x) => x.id === parent.teamId)
        const memberIds = new Set(team?.members.map((m) => m.employeeId) || [])
        if (parent.assigneeEmployeeId) memberIds.add(parent.assigneeEmployeeId)
        if (t.assigneeEmployeeId) memberIds.add(t.assigneeEmployeeId)
        const crew = empRows.filter((e) => memberIds.has(e.id))
        if (crew.length > 0) empRows = crew
      } else if (parent?.assigneeEmployeeId || t.assigneeEmployeeId) {
        const id = parent?.assigneeEmployeeId || t.assigneeEmployeeId
        const crew = empRows.filter((e) => e.id === id)
        if (crew.length > 0) empRows = crew
      }
      setEmployees(empRows)
      setTeams(tms)
      setEmployeeId(t.assigneeEmployeeId || parent?.assigneeEmployeeId || empRows[0]?.id || '')
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load task'))
    } finally {
      setLoading(false)
    }
  }, [auth, taskId])

  useEffect(() => {
    void load()
  }, [load])

  const warehouseTeams = useMemo(
    () => (doc ? teamsForWarehouse(teams, doc.warehouseId) : []),
    [teams, doc],
  )

  const selectedTeam = useMemo(() => {
    const preferred = teamId || parentRequest?.teamId || ''
    return warehouseTeams.find((t) => t.id === preferred)
  }, [warehouseTeams, teamId, parentRequest?.teamId])

  const assignableEmployees = useMemo(() => {
    if (parentRequest?.assigneeEmployeeId) {
      const primary = employees.filter((e) => e.id === parentRequest.assigneeEmployeeId)
      if (primary.length > 0) return primary
    }
    return employeesForTeam(employees, selectedTeam)
  }, [employees, selectedTeam, parentRequest?.assigneeEmployeeId])

  const empName = useCallback(
    (id: string | null | undefined) => {
      if (!id) return '—'
      const e = employees.find((x) => x.id === id)
      return e ? employeeLabel(e, doc?.warehouseId) : id
    },
    [employees, doc?.warehouseId],
  )

  const locName = useCallback(
    (id: string | null | undefined) => {
      if (!id) return '—'
      const l = locations.find((x) => x.id === id)
      return l ? `${l.code}${l.name ? ` — ${l.name}` : ''}` : id.slice(0, 8) + '…'
    },
    [locations],
  )

  async function run(action: () => Promise<WarehouseTask>, ok: string) {
    setBusy(true)
    try {
      setDoc(await action())
      toast.success(ok)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  async function assign(event: FormEvent) {
    event.preventDefault()
    setAssignError('')
    if (!taskId || !employeeId) {
      setAssignError('Select an employee to assign')
      toast.danger('Select an employee to assign')
      return
    }
    const isReassign = doc?.status === 'ASSIGNED' || doc?.status === 'IN_PROGRESS'
    await run(
      () =>
        isReassign
          ? warehouseTasksApi.reassign(taskId, employeeId, 'Reassigned from UI')
          : warehouseTasksApi.assign(taskId, employeeId, 'Assigned from UI'),
      isReassign ? 'Reassigned' : 'Assigned',
    )
  }

  if (loading) return <LoadingState />
  if (error || !doc) {
    return (
      <ErrorState title="Task unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const nextStep =
    doc.status === 'OPEN'
      ? 'Assign an employee, then Start → Confirm done'
      : doc.status === 'ASSIGNED'
        ? 'Click Start when work begins'
        : doc.status === 'IN_PROGRESS'
          ? 'Click Confirm done when finished (stock posts for logistics lines)'
          : doc.status === 'DONE'
            ? 'Task complete'
            : 'Cancelled'

  return (
    <div className="grid gap-6">
      <BackNav
        to={
          doc.documentType === 'LOGISTICS_REQUEST' && doc.documentId
            ? `/logistics/requests/${doc.documentId}`
            : '/warehouse-tasks'
        }
        label={
          doc.documentType === 'LOGISTICS_REQUEST' ? 'Back to logistics request' : 'All tasks'
        }
      />
      <PageHeader
        title={doc.number}
        subtitle={`${doc.taskType} · ${doc.priority} · ${doc.title}`}
      >
        <StatusBadge status={doc.status} />
        {doc.documentType === 'LOGISTICS_REQUEST' && doc.documentId ? (
          <Link to={`/logistics/requests/${doc.documentId}`}>
            <Button type="button" variant="secondary">
              Open {doc.reference || 'logistics request'}
            </Button>
          </Link>
        ) : null}
        {doc.status === 'ASSIGNED' ? (
          <Can permission={TaskPermissions.EXECUTE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => warehouseTasksApi.start(doc.id), 'Started')}
            >
              Start execution
            </Button>
          </Can>
        ) : null}
        {doc.status === 'IN_PROGRESS' ? (
          <Can permission={TaskPermissions.EXECUTE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => warehouseTasksApi.complete(doc.id), 'Completed')}
            >
              Confirm done
            </Button>
          </Can>
        ) : null}
        {doc.status !== 'DONE' && doc.status !== 'CANCELLED' ? (
          <Can permission={TaskPermissions.CANCEL}>
            <Button
              type="button"
              variant="secondary"
              loading={busy}
              onClick={() =>
                void run(() => warehouseTasksApi.cancel(doc.id, 'Cancelled from UI'), 'Cancelled')
              }
            >
              Cancel
            </Button>
          </Can>
        ) : null}
      </PageHeader>

      <SectionCard title="How to complete" description={nextStep}>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Assign a warehouse employee (from a logistics team when possible).</li>
          <li>Start the task when work begins (respects scheduled start if set).</li>
          <li>Confirm done — logistics lines post stock automatically when locations & product are set.</li>
        </ol>
      </SectionCard>

      <SectionCard title="Task details">
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Warehouse</dt>
            <dd className="mt-0.5 font-medium">
              {warehouse ? `${warehouse.code} — ${warehouse.name}` : doc.warehouseId.slice(0, 8) + '…'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Assignee</dt>
            <dd className="mt-0.5 font-medium">{empName(doc.assigneeEmployeeId)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Logistics team</dt>
            <dd className="mt-0.5 font-medium">
              {doc.teamId
                ? warehouseTeams.find((t) => t.id === doc.teamId)
                  ? `${warehouseTeams.find((t) => t.id === doc.teamId)!.code} — ${warehouseTeams.find((t) => t.id === doc.teamId)!.name}`
                  : doc.teamId.slice(0, 8) + '…'
                : parentRequest?.teamId
                  ? warehouseTeams.find((t) => t.id === parentRequest.teamId)
                    ? `${warehouseTeams.find((t) => t.id === parentRequest.teamId)!.code} — ${warehouseTeams.find((t) => t.id === parentRequest.teamId)!.name}`
                    : 'From request'
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Priority</dt>
            <dd className="mt-0.5 font-medium">{doc.priority}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Scheduled</dt>
            <dd className="mt-0.5 font-medium">
              {doc.scheduledAt ? new Date(doc.scheduledAt).toLocaleString() : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Due</dt>
            <dd className="mt-0.5 font-medium">
              {doc.dueAt ? new Date(doc.dueAt).toLocaleString() : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Started</dt>
            <dd className="mt-0.5 font-medium">
              {doc.startedAt ? new Date(doc.startedAt).toLocaleString() : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Completed</dt>
            <dd className="mt-0.5 font-medium">
              {doc.completedAt ? new Date(doc.completedAt).toLocaleString() : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">From location</dt>
            <dd className="mt-0.5 font-medium">{locName(doc.fromLocationId)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">To location</dt>
            <dd className="mt-0.5 font-medium">{locName(doc.toLocationId)}</dd>
          </div>
          {doc.status === 'IN_PROGRESS' && doc.documentType === 'LOGISTICS_REQUEST' ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <p className="mb-2 text-xs text-muted-foreground">
                If Confirm done fails (e.g. BLOCKED destination), change bins to ACTIVE locations and
                save, then complete again.
              </p>
              <form
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault()
                  void run(
                    () =>
                      warehouseTasksApi.update(doc.id, {
                        fromLocationId: fromLocationId || undefined,
                        toLocationId: toLocationId || undefined,
                      }),
                    'Locations updated',
                  )
                }}
              >
                <Field label="From bin" htmlFor="tsk-from" className="min-w-0 flex-1">
                  <Select
                    id="tsk-from"
                    value={fromLocationId}
                    onChange={(e) => setFromLocationId(e.target.value)}
                    options={[
                      { value: '', label: 'Select location' },
                      ...locations
                        .filter((l) => l.status === 'ACTIVE')
                        .map((l) => ({
                          value: l.id,
                          label: l.code ? `${l.code} — ${l.name || l.code}` : l.id.slice(0, 8),
                        })),
                    ]}
                  />
                </Field>
                <Field label="To bin (must be ACTIVE)" htmlFor="tsk-to" className="min-w-0 flex-1">
                  <Select
                    id="tsk-to"
                    value={toLocationId}
                    onChange={(e) => setToLocationId(e.target.value)}
                    options={[
                      { value: '', label: 'Select location' },
                      ...locations
                        .filter((l) => l.status === 'ACTIVE')
                        .map((l) => ({
                          value: l.id,
                          label: l.code ? `${l.code} — ${l.name || l.code}` : l.id.slice(0, 8),
                        })),
                    ]}
                  />
                </Field>
                <Button type="submit" variant="secondary" loading={busy} className="shrink-0">
                  Save locations
                </Button>
              </form>
            </div>
          ) : null}
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Product / qty</dt>
            <dd className="mt-0.5 font-medium">
              {product
                ? `${product.sku} — ${product.name}${doc.qty != null ? ` · qty ${doc.qty}` : ''}`
                : doc.productId
                  ? `${doc.productId.slice(0, 8)}…${doc.qty != null ? ` · qty ${doc.qty}` : ''}`
                  : 'Missing — parent request had no product line'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Reference</dt>
            <dd className="mt-0.5 font-medium">{doc.reference || '—'}</dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Description</dt>
            <dd className="mt-0.5 whitespace-pre-wrap">{doc.description || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      {doc.status === 'OPEN' || doc.status === 'ASSIGNED' || doc.status === 'IN_PROGRESS' ? (
        <SectionCard
          title={doc.status === 'OPEN' ? 'Assign crew' : 'Reassign crew'}
          description={
            parentRequest
              ? `Crew comes from logistics request ${parentRequest.number} (team → employee). Approve should have pre-assigned the request assignee.`
              : 'Choose a logistics team for this warehouse, then an employee from that team.'
          }
        >
          {parentRequest && doc.assigneeEmployeeId ? (
            <p className="mb-3 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm">
              Pre-assigned from request: <strong>{empName(doc.assigneeEmployeeId)}</strong>
              {parentRequest.teamId
                ? ` · team ${warehouseTeams.find((t) => t.id === parentRequest.teamId)?.code || '—'}`
                : ''}
            </p>
          ) : null}
          <form onSubmit={assign}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              {!parentRequest?.assigneeEmployeeId ? (
                <Field label="Logistics team" htmlFor="tsk-team" className="min-w-0 flex-1">
                  <Select
                    id="tsk-team"
                    value={teamId}
                    onChange={(e) => {
                      setTeamId(e.target.value)
                      setEmployeeId('')
                    }}
                    options={[
                      { value: '', label: 'Select team' },
                      ...warehouseTeams.map((t) => ({
                        value: t.id,
                        label: `${t.code} — ${t.name} (${t.members.length})`,
                      })),
                    ]}
                  />
                </Field>
              ) : null}
              <Field
                label="Employee"
                htmlFor="tsk-emp"
                required
                error={assignError}
                className="min-w-0 flex-1"
              >
                <Select
                  id="tsk-emp"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  options={[
                    { value: '', label: 'Select employee' },
                    ...assignableEmployees.map((e) => ({
                      value: e.id,
                      label: employeeLabel(e, doc.warehouseId),
                    })),
                  ]}
                  invalid={Boolean(assignError)}
                />
              </Field>
              <Can permission={TaskPermissions.ASSIGN}>
                <Button type="submit" loading={busy} className="shrink-0">
                  {doc.status === 'OPEN' ? 'Assign' : 'Reassign'}
                </Button>
              </Can>
            </div>
            {!parentRequest?.assigneeEmployeeId ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {warehouseTeams.length === 0
                  ? 'No teams for this warehouse.'
                  : 'Team filters the employee list to its members.'}
              </p>
            ) : null}
          </form>
        </SectionCard>
      ) : null}

      <SectionCard title="Assignment history">
        <ul className="grid gap-2">
          {doc.assignments.length === 0 ? (
            <li className="text-sm text-muted-foreground">No assignments yet.</li>
          ) : (
            doc.assignments.map((a) => (
              <li key={a.id} className="rounded-md border border-border px-3 py-2 text-sm">
                <span className="font-medium">{empName(a.employeeId)}</span>
                {' · '}
                {new Date(a.assignedAt).toLocaleString()}
                {a.unassignedAt ? ` → ${new Date(a.unassignedAt).toLocaleString()}` : ' (current)'}
                {a.reason ? ` · ${a.reason}` : ''}
              </li>
            ))
          )}
        </ul>
      </SectionCard>
    </div>
  )
}
