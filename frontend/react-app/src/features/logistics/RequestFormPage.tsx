import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Department, Employee, Product, StorageLocation, Warehouse } from '../../core/api/page.types'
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
import { warehousesApi, departmentsApi } from '../warehouse/warehouse.api'
import { warehouseStructureApi } from '../warehouse/location.api'
import { employeesApi } from '../hr/employees.api'
import { productsApi } from '../product/product.api'
import {
  logisticsRequestsApi,
  logisticsTeamsApi,
  type LogisticsPriority,
  type LogisticsRequestType,
  type LogisticsTeam,
} from './logistics.api'
import {
  activeLocationOptions,
  collectLogisticsReadyIssues,
  employeeLabel,
  employeesForTeam,
  teamsForWarehouse,
  validateLogisticsSchedule,
} from './logistics.helpers'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function RequestFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [fromLocations, setFromLocations] = useState<StorageLocation[]>([])
  const [toLocations, setToLocations] = useState<StorageLocation[]>([])
  const [teams, setTeams] = useState<LogisticsTeam[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const [requestType, setRequestType] = useState<LogisticsRequestType>('INTERNAL_MOVE')
  const [priority, setPriority] = useState<LogisticsPriority>('NORMAL')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [fromWarehouseId, setFromWarehouseId] = useState('')
  const [toWarehouseId, setToWarehouseId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [fromLocationId, setFromLocationId] = useState('')
  const [toLocationId, setToLocationId] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [teamId, setTeamId] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [lineProductId, setLineProductId] = useState('')
  const [lineQty, setLineQty] = useState('1')
  const [lineLotHint, setLineLotHint] = useState('')
  const [lineFromLocationId, setLineFromLocationId] = useState('')
  const [lineToLocationId, setLineToLocationId] = useState('')
  const [draftLines, setDraftLines] = useState<
    {
      productId: string
      qty: number
      lotHint?: string
      fromLocationId?: string
      toLocationId?: string
    }[]
  >([])

  const isTransfer =
    requestType === 'WAREHOUSE_TRANSFER' || requestType === 'WAREHOUSE_TO_WAREHOUSE'
  const originWarehouseId = isTransfer ? fromWarehouseId || warehouseId : warehouseId
  const destWarehouseId = isTransfer ? toWarehouseId : warehouseId

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, dept, tms, pr] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        departmentsApi.listAll({ size: 100 }).catch(() => ({ content: [] as Department[] })),
        logisticsTeamsApi.list({ activeOnly: true }),
        productsApi.list({ size: 200, status: 'ACTIVE' }),
      ])
      const active = wh.content.filter((w) => w.status === 'ACTIVE')
      setWarehouses(active)
      setDepartments(dept.content || [])
      setTeams(tms)
      setProducts(pr.content)
      setLineProductId(pr.content[0]?.id || '')
      const preferred =
        active.find((w) => w.code === 'WH-CASA') ||
        active.find((w) => (w.name || '').toLowerCase().includes('casa')) ||
        active[0]
      if (preferred) {
        setWarehouseId(preferred.id)
        setTitle(`Internal move · ${preferred.name}`)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const wh = warehouses.find((w) => w.id === warehouseId)
    if (!wh) return
    const labels: Record<LogisticsRequestType, string> = {
      INTERNAL_MOVE: 'Internal move',
      WAREHOUSE_TRANSFER: 'Transfer prep (corridor)',
      DEPT_TO_WAREHOUSE: 'Department request',
      WAREHOUSE_TO_WAREHOUSE: 'Warehouse → warehouse (ship + receive)',
    }
    setTitle(`${labels[requestType]} · ${wh.name}`)
  }, [requestType, warehouseId, warehouses])

  useEffect(() => {
    if (!warehouseId) {
      setEmployees([])
      return
    }
    let cancelled = false
    void Promise.all([
      employeesApi.list({ size: 200, warehouseId, status: 'ACTIVE' }),
      departmentsApi.list(warehouseId, { size: 100 }).catch(() => ({ content: [] as Department[] })),
    ]).then(([emps, depts]) => {
      if (cancelled) return
      setEmployees(emps.content)
      if (depts.content?.length) setDepartments(depts.content)
      setTeamId('')
      setEmployeeId('')
      setDepartmentId('')
    })
    return () => {
      cancelled = true
    }
  }, [warehouseId])

  useEffect(() => {
    if (!originWarehouseId) {
      setFromLocations([])
      setFromLocationId('')
      return
    }
    let cancelled = false
    void warehouseStructureApi
      .listLocationsByWarehouse(originWarehouseId)
      .catch(() => [] as StorageLocation[])
      .then((locs) => {
        if (cancelled) return
        setFromLocations(locs)
        setFromLocationId('')
        setLineFromLocationId('')
      })
    return () => {
      cancelled = true
    }
  }, [originWarehouseId])

  useEffect(() => {
    if (!destWarehouseId) {
      setToLocations([])
      setToLocationId('')
      return
    }
    let cancelled = false
    void warehouseStructureApi
      .listLocationsByWarehouse(destWarehouseId)
      .catch(() => [] as StorageLocation[])
      .then((locs) => {
        if (cancelled) return
        setToLocations(locs)
        setToLocationId('')
        setLineToLocationId('')
      })
    return () => {
      cancelled = true
    }
  }, [destWarehouseId])

  const warehouseTeams = useMemo(
    () => teamsForWarehouse(teams, warehouseId),
    [teams, warehouseId],
  )

  const selectedTeam = useMemo(
    () => warehouseTeams.find((t) => t.id === teamId),
    [warehouseTeams, teamId],
  )

  const assignableEmployees = useMemo(
    () => employeesForTeam(employees, selectedTeam),
    [employees, selectedTeam],
  )

  useEffect(() => {
    if (!employeeId) return
    if (!assignableEmployees.some((e) => e.id === employeeId)) {
      setEmployeeId(assignableEmployees[0]?.id || '')
    }
  }, [assignableEmployees, employeeId])

  const whOptions = warehouses.map((w) => ({
    value: w.id,
    label: `${w.code} — ${w.name}`,
  }))

  const sameWarehouseLocations = !isTransfer || originWarehouseId === destWarehouseId
  const fromLocOptions = activeLocationOptions(fromLocations)
  const toLocOptions = activeLocationOptions(toLocations, {
    excludeId: sameWarehouseLocations ? fromLocationId || null : null,
  })
  const lineFromOptions = activeLocationOptions(fromLocations, { placeholder: 'Use header from' })
  const lineToOptions = activeLocationOptions(toLocations, {
    placeholder: 'Use header to',
    excludeId:
      sameWarehouseLocations && (lineFromLocationId || fromLocationId)
        ? lineFromLocationId || fromLocationId
        : null,
  })

  const selectedLineProduct = products.find((p) => p.id === lineProductId)
  const lineNeedsLot = selectedLineProduct?.trackingMode === 'LOT'

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!warehouseId) next.warehouseId = 'Warehouse is required'
    if (!title.trim()) next.title = 'Title is required'
    const scheduleErr = validateLogisticsSchedule(scheduledAt, dueAt)
    if (scheduleErr) next.schedule = scheduleErr
    if (
      (requestType === 'WAREHOUSE_TRANSFER' || requestType === 'WAREHOUSE_TO_WAREHOUSE') &&
      !toWarehouseId
    ) {
      next.toWarehouseId = 'Destination warehouse is required'
    }
    if (requestType === 'WAREHOUSE_TO_WAREHOUSE' && !fromWarehouseId) {
      next.fromWarehouseId = 'Origin warehouse is required for warehouse → warehouse'
    }
    if (
      (requestType === 'WAREHOUSE_TRANSFER' || requestType === 'WAREHOUSE_TO_WAREHOUSE') &&
      toWarehouseId &&
      toWarehouseId === (fromWarehouseId || warehouseId)
    ) {
      next.toWarehouseId = 'Destination must differ from origin warehouse'
    }
    if (requestType === 'DEPT_TO_WAREHOUSE' && !departmentId) {
      next.departmentId = 'Department is required'
    }
    if (teamId && selectedTeam && selectedTeam.members.length === 0 && !employeeId) {
      next.assignment = 'Selected team has no members — pick an employee or add members to the team'
    }
    for (const issue of collectLogisticsReadyIssues({
      fromLocationId,
      toLocationId,
      lines: draftLines,
      teamId,
      assigneeEmployeeId: employeeId,
      scheduledAt,
      dueAt,
      requireSchedule: false,
      requireCrew: true,
      requireLines: true,
    })) {
      if (!next[issue.field]) next[issue.field] = issue.message
    }
    if (scheduleErr) next.schedule = scheduleErr
    setFieldErrors(next)
    const first = Object.values(next)[0] || ''
    setFormError(first)
    if (first) toast.danger(first)
    return Object.keys(next).length === 0
  }

  function addDraftLine() {
    if (!lineProductId) {
      const msg = 'Select a product'
      setFieldErrors((p) => ({ ...p, lines: msg }))
      toast.danger(msg)
      return
    }
    const qty = Number(lineQty)
    if (!Number.isFinite(qty) || qty <= 0) {
      const msg = 'Qty must be > 0'
      setFieldErrors((p) => ({ ...p, lines: msg }))
      toast.danger(msg)
      return
    }
    if (lineNeedsLot && !lineLotHint.trim()) {
      const msg = 'Lot code is required for LOT-tracked products'
      setFieldErrors((p) => ({ ...p, lines: msg }))
      toast.danger(msg)
      return
    }
    const effectiveFrom = lineFromLocationId || fromLocationId
    const effectiveTo = lineToLocationId || toLocationId
    if (effectiveFrom && effectiveTo && effectiveFrom === effectiveTo) {
      const msg = 'Line from and to locations must differ'
      setFieldErrors((p) => ({ ...p, lines: msg }))
      toast.danger(msg)
      return
    }
    setDraftLines((rows) => [
      ...rows,
      {
        productId: lineProductId,
        qty,
        lotHint: lineLotHint.trim() || undefined,
        fromLocationId: lineFromLocationId || fromLocationId || undefined,
        toLocationId: lineToLocationId || toLocationId || undefined,
      },
    ])
    setLineLotHint('')
    setFieldErrors((p) => {
      const next = { ...p }
      delete next.lines
      return next
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!validate()) return

    setSaving(true)
    try {
      const created = await logisticsRequestsApi.create({
        requestType,
        priority,
        title: title.trim(),
        notes: notes || undefined,
        warehouseId,
        fromWarehouseId:
          requestType === 'WAREHOUSE_TO_WAREHOUSE'
            ? fromWarehouseId
            : requestType === 'WAREHOUSE_TRANSFER'
              ? fromWarehouseId || warehouseId
              : undefined,
        toWarehouseId:
          requestType === 'WAREHOUSE_TRANSFER' || requestType === 'WAREHOUSE_TO_WAREHOUSE'
            ? toWarehouseId
            : undefined,
        departmentId: requestType === 'DEPT_TO_WAREHOUSE' ? departmentId : undefined,
        fromLocationId: fromLocationId || undefined,
        toLocationId: toLocationId || undefined,
        scheduledAt: new Date(scheduledAt).toISOString(),
        dueAt: new Date(dueAt).toISOString(),
      })
      for (const line of draftLines) {
        await logisticsRequestsApi.addLine(created.id, {
          productId: line.productId,
          qty: line.qty,
          lotHint: line.lotHint,
          fromLocationId: line.fromLocationId || fromLocationId,
          toLocationId: line.toLocationId || toLocationId,
        })
      }
      if (teamId || employeeId) {
        await logisticsRequestsApi.assign(created.id, {
          teamId: teamId || undefined,
          employeeId: employeeId || undefined,
        })
      }
      toast.success('Request created — Validate → Approve to spawn assigned warehouse tasks')
      void navigate(`/logistics/requests/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <FormPage onSubmit={submit}>
      <BackNav to="/logistics/requests" label="Requests" />
      <PageHeader
        title="New logistics operation"
        subtitle="Fill operation, locations, schedule and crew. Then Validate → Approve to create warehouse tasks."
      />

      <FormSection
        title="1. Operation"
        description="What kind of movement and which warehouse owns the work."
      >
        <FormGrid>
          <Field label="Operation type" htmlFor="lor-type" required>
            <Select
              id="lor-type"
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as LogisticsRequestType)}
              options={[
                { value: 'INTERNAL_MOVE', label: 'Internal movement (same warehouse)' },
                {
                  value: 'WAREHOUSE_TRANSFER',
                  label: 'Warehouse transfer — single TRANSFER_PREP on origin',
                },
                {
                  value: 'WAREHOUSE_TO_WAREHOUSE',
                  label: 'Warehouse → warehouse — ship + receive tasks',
                },
                { value: 'DEPT_TO_WAREHOUSE', label: 'Department → warehouse' },
              ]}
            />
          </Field>
          <Field label="Priority" htmlFor="lor-pri" required>
            <Select
              id="lor-pri"
              value={priority}
              onChange={(e) => setPriority(e.target.value as LogisticsPriority)}
              options={['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((p) => ({ value: p, label: p }))}
            />
          </Field>
          <Field
            label="Operating warehouse"
            htmlFor="lor-wh"
            required
            error={fieldErrors.warehouseId}
          >
            <Select
              id="lor-wh"
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              options={whOptions}
              required
              invalid={Boolean(fieldErrors.warehouseId)}
            />
          </Field>
          {requestType === 'WAREHOUSE_TRANSFER' || requestType === 'WAREHOUSE_TO_WAREHOUSE' ? (
            <>
              <Field
                label={
                  requestType === 'WAREHOUSE_TO_WAREHOUSE'
                    ? 'From warehouse (required)'
                    : 'From warehouse (defaults to operating)'
                }
                htmlFor="lor-from"
                required={requestType === 'WAREHOUSE_TO_WAREHOUSE'}
                error={fieldErrors.fromWarehouseId}
              >
                <Select
                  id="lor-from"
                  value={fromWarehouseId || (requestType === 'WAREHOUSE_TRANSFER' ? warehouseId : '')}
                  onChange={(e) => setFromWarehouseId(e.target.value)}
                  options={
                    requestType === 'WAREHOUSE_TO_WAREHOUSE'
                      ? [{ value: '', label: 'Select origin warehouse' }, ...whOptions]
                      : whOptions
                  }
                  required={requestType === 'WAREHOUSE_TO_WAREHOUSE'}
                  invalid={Boolean(fieldErrors.fromWarehouseId)}
                />
              </Field>
              <Field
                label="To warehouse"
                htmlFor="lor-to"
                required
                error={fieldErrors.toWarehouseId}
              >
                <Select
                  id="lor-to"
                  value={toWarehouseId}
                  onChange={(e) => setToWarehouseId(e.target.value)}
                  options={[{ value: '', label: 'Select destination' }, ...whOptions]}
                  required
                  invalid={Boolean(fieldErrors.toWarehouseId)}
                />
              </Field>
            </>
          ) : null}
          {requestType === 'DEPT_TO_WAREHOUSE' ? (
            <Field
              label="Requesting department"
              htmlFor="lor-dept"
              required
              error={fieldErrors.departmentId}
            hint={!fieldErrors.departmentId ? 'Departments of the selected warehouse' : undefined}
            >
              <Select
                id="lor-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                options={[
                  { value: '', label: 'Select department' },
                  ...departments.map((d) => ({
                    value: d.id,
                    label: `${d.code} — ${d.name}`,
                  })),
                ]}
                required
                invalid={Boolean(fieldErrors.departmentId)}
              />
            </Field>
          ) : null}
          <FormGridFull>
            <Field
              label="Title"
              htmlFor="lor-title"
              required
              error={fieldErrors.title}
            >
              <Input
                id="lor-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                invalid={Boolean(fieldErrors.title)}
              />
            </Field>
          </FormGridFull>
          <FormGridFull>
            <Field label="Operations notes" htmlFor="lor-notes">
              <Textarea
                id="lor-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Dock constraints, special handling, contacts…"
              />
            </Field>
          </FormGridFull>
        </FormGrid>
      </FormSection>

      <FormSection
        title="2. Locations"
        description={
          requestType === 'DEPT_TO_WAREHOUSE'
            ? 'From = department staging / source bin · To = warehouse putaway location.'
            : isTransfer
              ? 'From location is on the origin warehouse · To location is on the destination warehouse.'
              : 'Source and destination bins used when the warehouse task posts stock.'
        }
      >
        <FormGrid>
          <Field
            label={isTransfer ? 'From location (origin WH)' : 'From location'}
            htmlFor="lor-from-loc"
            required
            error={fieldErrors.fromLocationId}
            hint={
              !fieldErrors.fromLocationId
                ? fromLocations.length === 0
                  ? 'No locations on origin warehouse — open Structure first'
                  : undefined
                : undefined
            }
          >
            <Select
              id="lor-from-loc"
              value={fromLocationId}
              onChange={(e) => {
                const nextFrom = e.target.value
                setFromLocationId(nextFrom)
                if (sameWarehouseLocations && toLocationId && nextFrom === toLocationId) {
                  setToLocationId('')
                  setFieldErrors((p) => ({
                    ...p,
                    toLocationId: 'From and to locations must differ — pick a different destination bin',
                  }))
                } else {
                  setFieldErrors((p) => {
                    const next = { ...p }
                    delete next.fromLocationId
                    delete next.toLocationId
                    return next
                  })
                }
              }}
              options={fromLocOptions}
              required
              invalid={Boolean(fieldErrors.fromLocationId)}
            />
          </Field>
          <Field
            label={
              requestType === 'DEPT_TO_WAREHOUSE'
                ? 'To location (putaway)'
                : isTransfer
                  ? 'To location (destination WH)'
                  : 'To location'
            }
            htmlFor="lor-to-loc"
            required
            error={fieldErrors.toLocationId}
            hint={
              !fieldErrors.toLocationId && sameWarehouseLocations
                ? 'Destination must be a different ACTIVE bin than From'
                : undefined
            }
          >
            <Select
              id="lor-to-loc"
              value={toLocationId}
              onChange={(e) => {
                setToLocationId(e.target.value)
                setFieldErrors((p) => {
                  const next = { ...p }
                  delete next.toLocationId
                  return next
                })
              }}
              options={toLocOptions}
              required
              invalid={Boolean(fieldErrors.toLocationId)}
            />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection
        title="3. Cargo lines"
        description="Each line becomes one warehouse task with product + qty (and lot when required). Optional per-line locations override the header."
      >
        <FormGrid>
          <Field label="Product" htmlFor="lor-line-prd" required error={fieldErrors.lines}>
            <Select
              id="lor-line-prd"
              value={lineProductId}
              onChange={(e) => setLineProductId(e.target.value)}
              options={[
                { value: '', label: 'Select product' },
                ...products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` })),
              ]}
              invalid={Boolean(fieldErrors.lines) && draftLines.length === 0}
            />
          </Field>
          <Field label="Qty" htmlFor="lor-line-qty" required>
            <Input
              id="lor-line-qty"
              type="number"
              min={0.001}
              step="0.001"
              value={lineQty}
              onChange={(e) => setLineQty(e.target.value)}
            />
          </Field>
          {lineNeedsLot ? (
            <Field label="Lot code" htmlFor="lor-line-lot" required>
              <Input
                id="lor-line-lot"
                value={lineLotHint}
                onChange={(e) => setLineLotHint(e.target.value)}
                placeholder="LOT-…"
              />
            </Field>
          ) : null}
          <Field label="Line from (optional)" htmlFor="lor-line-from">
            <Select
              id="lor-line-from"
              value={lineFromLocationId}
              onChange={(e) => {
                const nextFrom = e.target.value
                setLineFromLocationId(nextFrom)
                const effectiveFrom = nextFrom || fromLocationId
                if (
                  sameWarehouseLocations &&
                  lineToLocationId &&
                  effectiveFrom &&
                  lineToLocationId === effectiveFrom
                ) {
                  setLineToLocationId('')
                }
              }}
              options={lineFromOptions}
            />
          </Field>
          <Field label="Line to (optional)" htmlFor="lor-line-to">
            <Select
              id="lor-line-to"
              value={lineToLocationId}
              onChange={(e) => setLineToLocationId(e.target.value)}
              options={lineToOptions}
            />
          </Field>
          <div className="flex items-end">
            <Button type="button" variant="secondary" onClick={addDraftLine}>
              Add line
            </Button>
          </div>
        </FormGrid>
        {draftLines.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No cargo lines yet.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {draftLines.map((l, idx) => {
              const p = products.find((x) => x.id === l.productId)
              return (
                <li
                  key={`${l.productId}-${idx}`}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span>
                    L{idx + 1} · {p ? `${p.sku} — ${p.name}` : l.productId.slice(0, 8)} · qty {l.qty}
                    {l.lotHint ? ` · lot ${l.lotHint}` : ''}
                    {l.fromLocationId || l.toLocationId
                      ? ` · ${(fromLocations.find((x) => x.id === l.fromLocationId)?.code || 'from')} → ${(toLocations.find((x) => x.id === l.toLocationId)?.code || 'to')}`
                      : ''}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setDraftLines((rows) => rows.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </FormSection>

      <FormSection
        title="4. Schedule"
        description="Planned start and deadline. Approve before start time defers task spawn until scheduled."
      >
        <FormGrid>
          <Field
            label="Scheduled start"
            htmlFor="lor-sched"
            required
            error={fieldErrors.schedule}
          >
            <Input
              id="lor-sched"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              required
              invalid={Boolean(fieldErrors.schedule)}
            />
          </Field>
          <Field label="Due by" htmlFor="lor-due" required error={fieldErrors.schedule}>
            <Input
              id="lor-due"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              required
              invalid={Boolean(fieldErrors.schedule)}
            />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection
        title="5. Crew assignment"
        description="Pick a logistics team for this warehouse, then an employee from that team. Approve assigns every spawned task to this employee."
      >
        <FormGrid>
          <Field
            label="Logistics team"
            htmlFor="lor-team"
            hint={
              warehouseTeams.length === 0
                ? 'No teams for this warehouse — create one under Logistics → Teams'
                : 'Only teams linked to this warehouse (or org-wide)'
            }
          >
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
            label="Assignee employee"
            htmlFor="lor-emp"
            error={fieldErrors.assignment}
            hint={
              !fieldErrors.assignment
                ? teamId
                  ? 'Members of the selected team (falls back to warehouse staff if empty)'
                  : 'Select a team first, or pick any warehouse employee'
                : undefined
            }
          >
            <Select
              id="lor-emp"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              options={[
                { value: '', label: 'Select employee' },
                ...assignableEmployees.map((e) => ({
                  value: e.id,
                  label: employeeLabel(e, warehouseId),
                })),
              ]}
              invalid={Boolean(fieldErrors.assignment)}
            />
          </Field>
        </FormGrid>
      </FormSection>

      {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
      <FormActions>
        <Button type="submit" loading={saving}>
          Create logistics request
        </Button>
      </FormActions>
    </FormPage>
  )
}
