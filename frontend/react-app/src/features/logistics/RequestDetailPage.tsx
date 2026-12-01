import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee, Product, StorageLocation, Warehouse } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { employeesApi } from '../hr/employees.api'
import { productsApi } from '../product/product.api'
import { warehouseStructureApi } from '../warehouse/location.api'
import { warehousesApi } from '../warehouse/warehouse.api'
import {
  logisticsRequestsApi,
  logisticsTeamsApi,
  type LogisticsRequest,
  type LogisticsRequestStatus,
  type LogisticsTeam,
  type LogisticsTimelineEvent,
} from './logistics.api'
import {
  activeLocationOptions,
  collectLogisticsReadyIssues,
  employeeLabel,
  employeesForTeam,
  teamsForWarehouse,
  toDatetimeLocalValue,
  validateLogisticsSchedule,
} from './logistics.helpers'
import { LogisticsPermissions } from './logistics.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { cn } from '@/lib/utils'

const STEPS: { status: LogisticsRequestStatus; label: string }[] = [
  { status: 'DRAFT', label: '1. Draft' },
  { status: 'VALIDATED', label: '2. Validated' },
  { status: 'APPROVED', label: '3. Approved' },
  { status: 'IN_PROGRESS', label: '4. In progress' },
  { status: 'AWAITING_VALIDATION', label: '5. Confirm execution' },
  { status: 'COMPLETED', label: '6. Completed' },
]

function stepIndex(status: LogisticsRequestStatus): number {
  if (status === 'CANCELLED') return -1
  const i = STEPS.findIndex((s) => s.status === status)
  return i < 0 ? 0 : i
}

export function RequestDetailPage() {
  const { requestId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [doc, setDoc] = useState<LogisticsRequest | null>(null)
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [timeline, setTimeline] = useState<LogisticsTimelineEvent[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [teams, setTeams] = useState<LogisticsTeam[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [employeeId, setEmployeeId] = useState('')
  const [teamId, setTeamId] = useState('')
  const [productId, setProductId] = useState('')
  const [qty, setQty] = useState('1')
  const [lotHint, setLotHint] = useState('')
  const [lineFromLocationId, setLineFromLocationId] = useState('')
  const [lineToLocationId, setLineToLocationId] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [assignError, setAssignError] = useState('')
  const [scheduleError, setScheduleError] = useState('')
  const [fromLocationId, setFromLocationId] = useState('')
  const [toLocationId, setToLocationId] = useState('')
  const [locationError, setLocationError] = useState('')
  const [incidentTitle, setIncidentTitle] = useState('')
  const [incidentDesc, setIncidentDesc] = useState('')
  const [incidentSeverity, setIncidentSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>(
    'MEDIUM',
  )
  const [resolveNotes, setResolveNotes] = useState('')

  const load = useCallback(async () => {
    if (!requestId) return
    setLoading(true)
    setError(null)
    try {
      const [d, events] = await Promise.all([
        logisticsRequestsApi.get(requestId),
        logisticsRequestsApi.timeline(requestId),
      ])
      setDoc(d)
      setTimeline(events)
      setScheduledAt(toDatetimeLocalValue(d.scheduledAt))
      setDueAt(toDatetimeLocalValue(d.dueAt))
      setFromLocationId(d.fromLocationId || '')
      setToLocationId(d.toLocationId || '')
      setTeamId(d.teamId || '')
      setEmployeeId(d.assigneeEmployeeId || '')
      const warehouseIds = [
        ...new Set(
          [d.warehouseId, d.fromWarehouseId, d.toWarehouseId].filter(Boolean) as string[],
        ),
      ]
      const [wh, empsAtWh, tms, pr, locLists] = await Promise.all([
        warehousesApi.get(d.warehouseId).catch(() => null),
        employeesApi.list({ size: 200, warehouseId: d.warehouseId, status: 'ACTIVE' }),
        logisticsTeamsApi.list({ activeOnly: true }),
        productsApi.list({ size: 100, status: 'ACTIVE' }),
        Promise.all(
          warehouseIds.map((id) =>
            warehouseStructureApi.listLocationsByWarehouse(id).catch(() => [] as StorageLocation[]),
          ),
        ),
      ])
      setWarehouse(wh)
      const locById = new Map<string, StorageLocation>()
      for (const list of locLists) {
        for (const loc of list) locById.set(loc.id, loc)
      }
      setLocations([...locById.values()])
      let empRows = empsAtWh.content
      if (empRows.length === 0) {
        empRows = (await employeesApi.list({ size: 200, status: 'ACTIVE' })).content
      }
      setEmployees(empRows)
      setTeams(tms)
      setProducts(pr.content)
      setProductId((prev) => prev || pr.content[0]?.id || '')
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load request'))
    } finally {
      setLoading(false)
    }
  }, [auth, requestId])

  useEffect(() => {
    void load()
  }, [load])

  async function run(action: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try {
      await action()
      toast.success(ok)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  async function addLine(event: FormEvent) {
    event.preventDefault()
    if (!requestId || !productId) return
    const product = products.find((p) => p.id === productId)
    if (product?.trackingMode === 'LOT' && !lotHint.trim()) {
      toast.danger('Lot code is required for LOT-tracked products')
      return
    }
    const effectiveFrom = lineFromLocationId || doc?.fromLocationId || ''
    const effectiveTo = lineToLocationId || doc?.toLocationId || ''
    if (!effectiveFrom || !effectiveTo) {
      toast.danger('Set request From/To locations (or line overrides) before adding a line')
      return
    }
    if (effectiveFrom === effectiveTo) {
      toast.danger('Line from and to locations must differ')
      return
    }
    await run(
      () =>
        logisticsRequestsApi.addLine(requestId, {
          productId,
          qty: Number(qty) || 1,
          lotHint: lotHint.trim() || undefined,
          fromLocationId: lineFromLocationId || doc?.fromLocationId || undefined,
          toLocationId: lineToLocationId || doc?.toLocationId || undefined,
        }),
      'Line added',
    )
    setLotHint('')
  }

  function readinessIssues() {
    if (!doc) return []
    return collectLogisticsReadyIssues({
      fromLocationId: doc.fromLocationId,
      toLocationId: doc.toLocationId,
      lines: doc.lines,
      teamId: doc.teamId,
      assigneeEmployeeId: doc.assigneeEmployeeId,
      scheduledAt: doc.scheduledAt,
      dueAt: doc.dueAt,
      requireSchedule: true,
      requireCrew: true,
      requireLines: true,
    })
  }

  function assertReadyFor(actionLabel: string): boolean {
    const issues = readinessIssues()
    if (issues.length === 0) return true
    toast.danger(`${actionLabel}: ${issues[0].message}`)
    return false
  }

  async function saveLocations(event: FormEvent) {
    event.preventDefault()
    setLocationError('')
    if (!requestId || !doc || doc.status !== 'DRAFT') return
    if (!fromLocationId) {
      setLocationError('From location is required')
      toast.danger('From location is required')
      return
    }
    if (!toLocationId) {
      setLocationError('To location is required')
      toast.danger('To location is required')
      return
    }
    if (fromLocationId === toLocationId) {
      const msg = 'From and to locations must differ — pick a different destination bin'
      setLocationError(msg)
      toast.danger(msg)
      return
    }
    await run(
      () =>
        logisticsRequestsApi.update(requestId, {
          title: doc.title,
          notes: doc.notes,
          priority: doc.priority,
          scheduledAt: doc.scheduledAt,
          dueAt: doc.dueAt,
          fromLocationId,
          toLocationId,
        }),
      'Locations updated',
    )
  }

  const warehouseTeams = useMemo(
    () => (doc ? teamsForWarehouse(teams, doc.warehouseId) : []),
    [doc, teams],
  )
  const selectedTeam = useMemo(
    () => warehouseTeams.find((t) => t.id === teamId),
    [warehouseTeams, teamId],
  )
  const assignableEmployees = useMemo(
    () => employeesForTeam(employees, selectedTeam),
    [employees, selectedTeam],
  )

  async function assign(event: FormEvent) {
    event.preventDefault()
    setAssignError('')
    if (!requestId) return
    if (!teamId && !employeeId) {
      setAssignError('Select a team and/or an employee')
      return
    }
    await run(
      () =>
        logisticsRequestsApi.assign(requestId, {
          employeeId: employeeId || undefined,
          teamId: teamId || undefined,
        }),
      'Assignment saved',
    )
  }

  async function saveSchedule(event: FormEvent) {
    event.preventDefault()
    setScheduleError('')
    if (!requestId || !doc || doc.status !== 'DRAFT') return
    const err = validateLogisticsSchedule(scheduledAt, dueAt)
    if (err) {
      setScheduleError(err)
      return
    }
    await run(
      () =>
        logisticsRequestsApi.update(requestId, {
          title: doc.title,
          notes: doc.notes,
          priority: doc.priority,
          scheduledAt: new Date(scheduledAt).toISOString(),
          dueAt: new Date(dueAt).toISOString(),
          fromLocationId: doc.fromLocationId,
          toLocationId: doc.toLocationId,
        }),
      'Schedule updated',
    )
  }

  async function reportIncident(event: FormEvent) {
    event.preventDefault()
    if (!requestId || !incidentTitle.trim()) return
    await run(
      () =>
        logisticsRequestsApi.reportIncident(requestId, {
          title: incidentTitle.trim(),
          description: incidentDesc || undefined,
          severity: incidentSeverity,
          assigneeEmployeeId: employeeId || undefined,
        }),
      'Incident reported',
    )
    setIncidentTitle('')
    setIncidentDesc('')
    setIncidentSeverity('MEDIUM')
  }

  async function saveReschedule(event: FormEvent) {
    event.preventDefault()
    setScheduleError('')
    if (!requestId || !doc) return
    if (doc.status === 'DRAFT') {
      await saveSchedule(event)
      return
    }
    const err = validateLogisticsSchedule(scheduledAt, dueAt)
    if (err) {
      setScheduleError(err)
      toast.danger(err)
      return
    }
    await run(
      () =>
        logisticsRequestsApi.reschedule(requestId, {
          scheduledAt: new Date(scheduledAt).toISOString(),
          dueAt: new Date(dueAt).toISOString(),
        }),
      'Schedule updated',
    )
  }

  if (loading) return <LoadingState />
  if (error || !doc) {
    return (
      <ErrorState title="Request unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const current = stepIndex(doc.status)
  const nextHint =
    doc.status === 'DRAFT'
      ? 'Next: click Validate'
      : doc.status === 'VALIDATED'
        ? 'Next: click Approve (creates warehouse tasks, or defers until scheduled_at)'
        : doc.status === 'APPROVED' && !doc.tasksSpawnedAt
          ? 'Approved — waiting for scheduled_at before tasks spawn'
          : doc.status === 'APPROVED'
            ? 'Next: open linked tasks → Start → Confirm done'
            : doc.status === 'IN_PROGRESS'
              ? 'Finish linked tasks (stock posts on complete)'
              : doc.status === 'AWAITING_VALIDATION'
                ? 'Tasks finished — Confirm execution to close the request'
                : doc.status === 'COMPLETED'
                  ? 'Done — you can still report incidents below'
                  : 'Cancelled'

  const teamLabel = teams.find((t) => t.id === doc.teamId)
  const empLabel = employees.find((e) => e.id === doc.assigneeEmployeeId)
  const locLabel = (id: string | null | undefined) => {
    if (!id) return '—'
    const loc = locations.find((l) => l.id === id)
    if (!loc) return id.slice(0, 8) + '…'
    return loc.name?.trim()
      ? `${loc.code} — ${loc.name}`
      : loc.fullCode || loc.code
  }
  const issues = readinessIssues()
  const activeLocs = locations.filter((l) => l.status === 'ACTIVE')
  const fromLocOptions = activeLocationOptions(activeLocs)
  const toLocOptions = activeLocationOptions(activeLocs, {
    excludeId: fromLocationId || null,
    placeholder: 'Select destination',
  })
  const lineFromOptions = activeLocationOptions(activeLocs, { placeholder: 'Use request from' })
  const lineToOptions = activeLocationOptions(activeLocs, {
    placeholder: 'Use request to',
    excludeId: lineFromLocationId || fromLocationId || doc.fromLocationId || null,
  })

  return (
    <div className="grid gap-6">
      <BackNav to="/logistics/requests" label="All requests" />
      <PageHeader
        title={doc.number}
        subtitle={`${doc.requestType.replaceAll('_', ' ')} · ${doc.priority} · ${doc.title}`}
      >
        <StatusBadge status={doc.status} />
      </PageHeader>

      {doc.status === 'DRAFT' || doc.status === 'VALIDATED' ? (
        issues.length > 0 ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
          >
            <p className="font-medium text-destructive">Fix before {doc.status === 'DRAFT' ? 'Validate' : 'Approve'}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              {issues.map((issue, i) => (
                <li key={`${issue.field}-${i}`}>{issue.message}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            Ready to {doc.status === 'DRAFT' ? 'Validate' : 'Approve'} — locations, cargo, schedule and crew look good.
          </div>
        )
      ) : null}

      <SectionCard
        title="How this operation works"
        description={
          warehouse
            ? `Warehouse ${warehouse.code} — ${warehouse.name}`
            : 'End-to-end logistics flow'
        }
      >
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Set schedule + crew (team of this warehouse → employee of that team).</li>
          <li>Add product lines (lot + locations when needed) for stock movement.</li>
          <li>
            <strong>Validate</strong> then <strong>Approve</strong> — warehouse tasks are created and
            linked here.
          </li>
          <li>Open each task → Start → Confirm done (stock posts on complete).</li>
          <li>
            <strong>Confirm execution</strong> after all tasks finish to close the operation.
          </li>
        </ol>
      </SectionCard>

      {/* Visible workflow tracker + primary actions */}
      <SectionCard
        title="Workflow actions"
        description={nextHint}
      >
        <ol className="mb-5 flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li
              key={s.status}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium',
                doc.status === 'CANCELLED'
                  ? 'border-border text-muted-foreground'
                  : i < current
                    ? 'border-emerald-700/40 bg-emerald-500/15 text-emerald-950'
                    : i === current
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border text-muted-foreground',
              )}
            >
              {s.label}
            </li>
          ))}
          {doc.status === 'CANCELLED' ? (
            <li className="rounded-full border border-rose-700/40 bg-rose-500/15 px-3 py-1 text-xs font-medium text-rose-950">
              Cancelled
            </li>
          ) : null}
        </ol>

        {doc.tasksTotal > 0 ? (
          <div className="mb-5">
            <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
              <span>Task progress</span>
              <span className="tabular-nums text-foreground">
                {doc.tasksDone}/{doc.tasksTotal - doc.tasksCancelled} done · {doc.progressPercent}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-foreground transition-all"
                style={{ width: `${Math.min(100, Math.max(0, doc.progressPercent))}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {doc.status === 'DRAFT' ? (
            <Can permission={LogisticsPermissions.VALIDATE}>
              <Button
                type="button"
                loading={busy}
                disabled={issues.length > 0}
                onClick={() => {
                  if (!assertReadyFor('Validate')) return
                  void run(() => logisticsRequestsApi.validate(doc.id), 'Validated')
                }}
              >
                Validate
              </Button>
            </Can>
          ) : null}
          {doc.status === 'VALIDATED' ? (
            <Can permission={LogisticsPermissions.APPROVE}>
              <Button
                type="button"
                loading={busy}
                disabled={issues.length > 0}
                onClick={() => {
                  if (!assertReadyFor('Approve')) return
                  void run(() => logisticsRequestsApi.approve(doc.id), 'Approved — tasks created')
                }}
              >
                Approve (create tasks)
              </Button>
            </Can>
          ) : null}
          {doc.status === 'AWAITING_VALIDATION' ? (
            <Can permission={LogisticsPermissions.VALIDATE}>
              <Button
                type="button"
                loading={busy}
                onClick={() =>
                  void run(
                    () => logisticsRequestsApi.confirmExecution(doc.id),
                    'Execution confirmed — request completed',
                  )
                }
              >
                Confirm execution
              </Button>
            </Can>
          ) : null}
          {doc.status === 'APPROVED' || doc.status === 'IN_PROGRESS' ? (
            <Can permission={LogisticsPermissions.VALIDATE}>
              <Button
                type="button"
                variant="secondary"
                loading={busy}
                onClick={() =>
                  void run(
                    () => logisticsRequestsApi.confirmExecution(doc.id),
                    'Execution confirmed — request completed',
                  )
                }
              >
                Confirm execution
              </Button>
            </Can>
          ) : null}
          {doc.status !== 'COMPLETED' && doc.status !== 'CANCELLED' ? (
            <Can permission={LogisticsPermissions.CANCEL}>
              <Button
                type="button"
                variant="secondary"
                loading={busy}
                onClick={() =>
                  void run(
                    () => logisticsRequestsApi.cancel(doc.id, 'Cancelled from UI'),
                    'Cancelled',
                  )
                }
              >
                Cancel request
              </Button>
            </Can>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard
        title="Schedule & assignment"
        description="Scheduled/due drive planning and delayed alerts. Team filters employees for this warehouse."
      >
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Warehouse</dt>
            <dd className="mt-0.5 font-medium">
              {warehouse ? `${warehouse.code} — ${warehouse.name}` : doc.warehouseId.slice(0, 8) + '…'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Scheduled</dt>
            <dd className="mt-0.5 font-medium">
              {doc.scheduledAt ? new Date(doc.scheduledAt).toLocaleString() : 'Not set'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Due</dt>
            <dd className="mt-0.5 font-medium">
              {doc.dueAt ? new Date(doc.dueAt).toLocaleString() : 'Not set'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Team</dt>
            <dd className="mt-0.5 font-medium">
              {teamLabel ? `${teamLabel.code} — ${teamLabel.name}` : 'Not assigned'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Assignee</dt>
            <dd className="mt-0.5 font-medium">
              {empLabel
                ? `${empLabel.employeeNumber} — ${empLabel.firstName} ${empLabel.lastName}`
                : 'Not assigned'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">From → To</dt>
            <dd className="mt-0.5 font-medium">
              {locLabel(doc.fromLocationId)} → {locLabel(doc.toLocationId)}
            </dd>
          </div>
        </dl>

        {doc.status === 'DRAFT' ? (
          <Can permission={LogisticsPermissions.CREATE}>
            <form
              onSubmit={saveLocations}
              className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <Field label="From location" htmlFor="lor-from-edit" required error={locationError}>
                <Select
                  id="lor-from-edit"
                  value={fromLocationId}
                  onChange={(e) => {
                    const nextFrom = e.target.value
                    setFromLocationId(nextFrom)
                    if (toLocationId && nextFrom === toLocationId) {
                      setToLocationId('')
                      setLocationError(
                        'From and to locations must differ — pick a different destination bin',
                      )
                    } else {
                      setLocationError('')
                    }
                  }}
                  options={fromLocOptions}
                  invalid={Boolean(locationError)}
                />
              </Field>
              <Field label="To location" htmlFor="lor-to-edit" required>
                <Select
                  id="lor-to-edit"
                  value={toLocationId}
                  onChange={(e) => {
                    setToLocationId(e.target.value)
                    setLocationError('')
                  }}
                  options={toLocOptions}
                  invalid={Boolean(locationError)}
                />
              </Field>
              <Button type="submit" loading={busy} variant="secondary" className="shrink-0">
                Save locations
              </Button>
            </form>
            <form
              onSubmit={saveSchedule}
              className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end"
            >
              <Field
                label="Scheduled start"
                htmlFor="lor-sched-edit"
                required
                error={scheduleError}
                className="min-w-0 flex-1"
              >
                <Input
                  id="lor-sched-edit"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                  invalid={Boolean(scheduleError)}
                />
              </Field>
              <Field label="Due by" htmlFor="lor-due-edit" required className="min-w-0 flex-1">
                <Input
                  id="lor-due-edit"
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  required
                  invalid={Boolean(scheduleError)}
                />
              </Field>
              <Button type="submit" loading={busy} variant="secondary" className="shrink-0">
                Save schedule
              </Button>
            </form>
          </Can>
        ) : doc.status !== 'COMPLETED' && doc.status !== 'CANCELLED' ? (
          <Can permission={LogisticsPermissions.CREATE}>
            <form
              onSubmit={saveReschedule}
              className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end"
            >
              <Field
                label="Reschedule start"
                htmlFor="lor-resched"
                required
                error={scheduleError}
                className="min-w-0 flex-1"
              >
                <Input
                  id="lor-resched"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                  invalid={Boolean(scheduleError)}
                />
              </Field>
              <Field label="Due by" htmlFor="lor-redue" required className="min-w-0 flex-1">
                <Input
                  id="lor-redue"
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  required
                  invalid={Boolean(scheduleError)}
                />
              </Field>
              <Button type="submit" loading={busy} variant="secondary" className="shrink-0">
                Update schedule
              </Button>
            </form>
          </Can>
        ) : null}

        {doc.status !== 'COMPLETED' && doc.status !== 'CANCELLED' ? (
          <Can permission={LogisticsPermissions.ASSIGN}>
            <form onSubmit={assign} className="mt-4 border-t border-border pt-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field label="Logistics team" htmlFor="lor-team" className="min-w-0 flex-1">
                  <Select
                    id="lor-team"
                    value={teamId}
                    onChange={(e) => {
                      setTeamId(e.target.value)
                      setEmployeeId('')
                    }}
                    options={[
                      { value: '', label: 'Select team' },
                      ...warehouseTeams.map((t) => ({
                        value: t.id,
                        label: `${t.code} — ${t.name} (${t.members.length} members)`,
                      })),
                    ]}
                  />
                </Field>
                <Field
                  label="Employee"
                  htmlFor="lor-emp"
                  error={assignError}
                  className="min-w-0 flex-1"
                >
                  <Select
                    id="lor-emp"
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
                <Button type="submit" loading={busy} className="shrink-0">
                  Save assignment
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {warehouseTeams.length === 0
                  ? 'No teams for this warehouse — create under Logistics → Teams.'
                  : teamId
                    ? 'Employee list is filtered to the selected team.'
                    : 'Teams for this warehouse · pick a team to filter employees, or choose any employee.'}
              </p>
            </form>
          </Can>
        ) : null}
      </SectionCard>

      {doc.status === 'DRAFT' ? (
        <SectionCard
          title="Cargo lines (required)"
          description="Each line becomes a warehouse task with product + qty (+ lot/locations when set)."
        >
          <Can permission={LogisticsPermissions.CREATE}>
            <form onSubmit={addLine} className="mb-4 flex flex-wrap items-end gap-3">
              <Field label="Product" htmlFor="lor-prd">
                <Select
                  id="lor-prd"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  options={products.map((p) => ({
                    value: p.id,
                    label: `${p.sku} — ${p.name}`,
                  }))}
                />
              </Field>
              <Field label="Qty" htmlFor="lor-qty">
                <Input
                  id="lor-qty"
                  type="number"
                  min={0.001}
                  step="0.001"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </Field>
              {products.find((p) => p.id === productId)?.trackingMode === 'LOT' ? (
                <Field label="Lot code" htmlFor="lor-lot">
                  <Input
                    id="lor-lot"
                    value={lotHint}
                    onChange={(e) => setLotHint(e.target.value)}
                    placeholder="LOT-…"
                  />
                </Field>
              ) : null}
              <Field label="From (optional)" htmlFor="lor-line-from">
                <Select
                  id="lor-line-from"
                  value={lineFromLocationId}
                  onChange={(e) => {
                    const nextFrom = e.target.value
                    setLineFromLocationId(nextFrom)
                    const effectiveFrom = nextFrom || fromLocationId || doc.fromLocationId || ''
                    if (lineToLocationId && effectiveFrom && lineToLocationId === effectiveFrom) {
                      setLineToLocationId('')
                    }
                  }}
                  options={lineFromOptions}
                />
              </Field>
              <Field label="To (optional)" htmlFor="lor-line-to">
                <Select
                  id="lor-line-to"
                  value={lineToLocationId}
                  onChange={(e) => setLineToLocationId(e.target.value)}
                  options={lineToOptions}
                />
              </Field>
              <Button type="submit" loading={busy}>
                Add line
              </Button>
            </form>
          </Can>
          {doc.lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">No lines yet.</p>
          ) : (
            <ul className="grid gap-2">
              {doc.lines.map((l) => {
                const p = products.find((x) => x.id === l.productId)
                return (
                  <li
                    key={l.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <span>
                      L{l.lineNo} · {p ? `${p.sku} — ${p.name}` : l.productId.slice(0, 8)} · qty{' '}
                      {l.qty}
                      {l.lotHint ? ` · lot ${l.lotHint}` : ''}
                      {l.fromLocationId || l.toLocationId
                        ? ` · ${locLabel(l.fromLocationId)} → ${locLabel(l.toLocationId)}`
                        : ''}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      loading={busy}
                      onClick={() =>
                        void run(
                          () => logisticsRequestsApi.removeLine(doc.id, l.id),
                          'Line removed',
                        )
                      }
                    >
                      Remove
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </SectionCard>
      ) : doc.lines.length > 0 ? (
        <SectionCard title="Lines">
          <ul className="grid gap-2 text-sm">
            {doc.lines.map((l) => {
              const p = products.find((x) => x.id === l.productId)
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    L{l.lineNo} · {p ? `${p.sku}` : 'product'} · qty {l.qty}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {l.stockPostedAt
                      ? `Stock posted ${new Date(l.stockPostedAt).toLocaleString()}`
                      : l.spawnedTaskId
                        ? 'Task linked'
                        : '—'}
                  </span>
                </li>
              )
            })}
          </ul>
        </SectionCard>
      ) : null}

      <SectionCard
        title="Linked warehouse tasks"
        description="Created on Approve (or when scheduled_at arrives). Completing a task posts stock for its line."
      >
        {doc.tasks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm">
            {doc.status === 'DRAFT' ? (
              <p>
                Still <strong>DRAFT</strong> — scroll up to <strong>Workflow actions</strong>, click{' '}
                <strong>Validate</strong>, then <strong>Approve (create tasks)</strong>.
              </p>
            ) : doc.status === 'VALIDATED' ? (
              <p>
                Validated — click <strong>Approve (create tasks)</strong> in Workflow actions above.
              </p>
            ) : doc.status === 'APPROVED' && !doc.tasksSpawnedAt ? (
              <p>
                Approved — tasks are deferred until{' '}
                <strong>
                  {doc.scheduledAt ? new Date(doc.scheduledAt).toLocaleString() : 'scheduled start'}
                </strong>
                .
              </p>
            ) : (
              <p className="text-muted-foreground">No linked tasks on this request.</p>
            )}
          </div>
        ) : (
          <ul className="grid gap-2">
            {doc.tasks.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2.5 text-sm"
              >
                <div>
                  <Link
                    className="font-medium underline-offset-2 hover:underline"
                    to={`/warehouse-tasks/${t.id}`}
                  >
                    {t.number} — {t.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {t.taskType}
                    {t.qty != null ? ` · qty ${t.qty}` : ''}
                    {t.scheduledAt
                      ? ` · not before ${new Date(t.scheduledAt).toLocaleString()}`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={t.status} />
                  <Link to={`/warehouse-tasks/${t.id}`}>
                    <Button type="button" variant="secondary">
                      Open task
                    </Button>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="History" description="Audit timeline for this operation">
        {timeline.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events yet.</p>
        ) : (
          <ol className="relative grid gap-3 border-l border-border pl-4">
            {timeline.map((e) => (
              <li key={e.id} className="relative text-sm">
                <span className="absolute -left-[1.35rem] top-1.5 size-2 rounded-full bg-foreground" />
                <p className="font-medium">{e.message}</p>
                <p className="text-xs text-muted-foreground">
                  {e.eventType} · {new Date(e.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        )}
      </SectionCard>

      <SectionCard
        title="Incidents"
        description="Report, assign, escalate, or resolve. Full inbox: Logistics → Incidents."
      >
        <Can permission={LogisticsPermissions.INCIDENT}>
          <form
            onSubmit={reportIncident}
            className="mb-4 grid gap-3 rounded-lg border border-dashed border-border bg-muted/30 p-4 sm:grid-cols-2"
          >
            <Field label="Incident title" htmlFor="inc-title" required>
              <Input
                id="inc-title"
                value={incidentTitle}
                onChange={(e) => setIncidentTitle(e.target.value)}
                placeholder="e.g. Dock blocked"
                required
              />
            </Field>
            <Field label="Severity" htmlFor="inc-sev">
              <Select
                id="inc-sev"
                value={incidentSeverity}
                onChange={(e) =>
                  setIncidentSeverity(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')
                }
                options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => ({
                  value: s,
                  label: s,
                }))}
              />
            </Field>
            <Field label="Description" htmlFor="inc-desc" className="sm:col-span-2">
              <Textarea
                id="inc-desc"
                value={incidentDesc}
                onChange={(e) => setIncidentDesc(e.target.value)}
                rows={2}
                placeholder="What happened?"
              />
            </Field>
            <Field label="Resolution notes (when resolving)" htmlFor="inc-res">
              <Input
                id="inc-res"
                value={resolveNotes}
                onChange={(e) => setResolveNotes(e.target.value)}
                placeholder="Optional notes applied on Resolve"
              />
            </Field>
            <div className="flex items-end gap-2">
              <Button type="submit" loading={busy}>
                Report incident
              </Button>
              <Link to="/logistics/incidents">
                <Button type="button" variant="secondary">
                  Open inbox
                </Button>
              </Link>
            </div>
          </form>
        </Can>
        {doc.incidents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No incidents on this request.</p>
        ) : (
          <ul className="grid gap-2">
            {doc.incidents.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-mono text-xs">{i.number}</span> · {i.title} · {i.severity}
                  {(() => {
                    const emp = employees.find((e) => e.id === i.assigneeEmployeeId)
                    return emp ? ` · ${employeeLabel(emp)}` : ''
                  })()}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={i.status} />
                  {i.status !== 'RESOLVED' ? (
                    <Can permission={LogisticsPermissions.INCIDENT}>
                      {i.status === 'OPEN' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          loading={busy}
                          onClick={() =>
                            void run(
                              () =>
                                logisticsRequestsApi.escalateIncident(
                                  i.id,
                                  'Escalated from request detail',
                                ),
                              'Incident escalated',
                            )
                          }
                        >
                          Escalate
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="secondary"
                        loading={busy}
                        onClick={() =>
                          void run(
                            () =>
                              logisticsRequestsApi.resolveIncident(
                                doc.id,
                                i.id,
                                resolveNotes.trim() || 'Resolved from UI',
                              ),
                            'Incident resolved',
                          )
                        }
                      >
                        Resolve
                      </Button>
                    </Can>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}
