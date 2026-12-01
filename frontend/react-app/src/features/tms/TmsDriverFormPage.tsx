import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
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
import { organisationApi } from '../warehouse/warehouse.api'
import { employeesApi } from '../hr/employees.api'
import type { Employee } from '../../core/api/page.types'
import { BackNav } from '@/shared/components/BackNav'
import { FormGridFull } from '@/shared/components/FormGrid'
import { FormActions, FormGrid, FormPage, FormSection } from '@/shared/components/FormSection'
import { Badge } from '@/components/ui/badge'
import {
  tmsDriversApi,
  tmsLocationsApi,
  type TmsDriver,
  type TmsDriverOpsStatus,
  type TmsDriverPayload,
  type TmsLicenseClass,
  type TmsLocation,
} from './tms.api'

const LICENSE_OPTIONS: { value: TmsLicenseClass; label: string }[] = [
  { value: 'A', label: 'A — Motorcycle' },
  { value: 'B', label: 'B — Car / light van' },
  { value: 'BE', label: 'BE — Car + trailer' },
  { value: 'C', label: 'C — Truck' },
  { value: 'CE', label: 'CE — Truck + trailer' },
  { value: 'D', label: 'D — Bus' },
  { value: 'DE', label: 'DE — Bus + trailer' },
  { value: 'OTHER', label: 'Other' },
]

const OPS_OPTIONS: { value: TmsDriverOpsStatus; label: string }[] = [
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'ON_TRIP', label: 'On trip' },
  { value: 'OFF_DUTY', label: 'Off duty' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'OUT_OF_SERVICE', label: 'Out of service' },
]

type FormState = {
  employeeId: string
  licenseNo: string
  licenseClass: TmsLicenseClass
  licenseExpiry: string
  medicalExpiry: string
  homeLocationId: string
  maxDailyHours: string
  maxWeeklyHours: string
  restHoursMin: string
  operationalStatus: TmsDriverOpsStatus
  notes: string
  active: boolean
}

const emptyForm = (): FormState => ({
  employeeId: '',
  licenseNo: '',
  licenseClass: 'C',
  licenseExpiry: '',
  medicalExpiry: '',
  homeLocationId: '',
  maxDailyHours: '9',
  maxWeeklyHours: '56',
  restHoursMin: '11',
  operationalStatus: 'AVAILABLE',
  notes: '',
  active: true,
})

function numOrUndef(v: string): number | undefined {
  const t = v.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

function fromDriver(d: TmsDriver): FormState {
  return {
    employeeId: d.employeeId || '',
    licenseNo: d.licenseNo || '',
    licenseClass: d.licenseClass || 'C',
    licenseExpiry: d.licenseExpiry || '',
    medicalExpiry: d.medicalExpiry || '',
    homeLocationId: d.homeLocationId || '',
    maxDailyHours: d.maxDailyHours != null ? String(d.maxDailyHours) : '9',
    maxWeeklyHours: d.maxWeeklyHours != null ? String(d.maxWeeklyHours) : '56',
    restHoursMin: d.restHoursMin != null ? String(d.restHoursMin) : '11',
    operationalStatus: d.operationalStatus || 'AVAILABLE',
    notes: d.notes || '',
    active: d.active,
  }
}

function toPayload(form: FormState): TmsDriverPayload {
  return {
    employeeId: form.employeeId,
    licenseNo: form.licenseNo.trim() || undefined,
    licenseClass: form.licenseClass,
    licenseExpiry: form.licenseExpiry || null,
    medicalExpiry: form.medicalExpiry || null,
    homeLocationId: form.homeLocationId || null,
    maxDailyHours: numOrUndef(form.maxDailyHours) ?? 9,
    maxWeeklyHours: numOrUndef(form.maxWeeklyHours) ?? 56,
    restHoursMin: numOrUndef(form.restHoursMin) ?? 11,
    operationalStatus: form.operationalStatus,
    active: form.active,
    notes: form.notes.trim() || undefined,
  }
}

export function TmsDriverFormPage() {
  const { driverId } = useParams<{ driverId: string }>()
  const isEdit = Boolean(driverId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [driver, setDriver] = useState<TmsDriver | null>(null)
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [linkedEmployeeIds, setLinkedEmployeeIds] = useState<Set<string>>(new Set())
  const [form, setForm] = useState<FormState>(emptyForm)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === form.employeeId) ?? null,
    [employees, form.employeeId],
  )

  const employeeOptions = useMemo(() => {
    return employees
      .filter((e) => !linkedEmployeeIds.has(e.id) || e.id === form.employeeId)
      .map((e) => ({
        value: e.id,
        label: `${e.employeeNumber} — ${e.firstName} ${e.lastName}`.trim(),
      }))
  }, [employees, linkedEmployeeIds, form.employeeId])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [locs, empPage, existingDrivers] = await Promise.all([
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
        employeesApi.list({ size: 200, status: 'ACTIVE' }),
        tmsDriversApi.list({ organisationId: org.id }),
      ])
      setLocations(locs)
      setEmployees(empPage.content)
      setLinkedEmployeeIds(new Set(existingDrivers.map((d) => d.employeeId).filter(Boolean)))
      if (driverId) {
        const existing = await tmsDriversApi.get(driverId)
        setDriver(existing)
        setForm(fromDriver(existing))
      } else {
        setDriver(null)
        setForm(emptyForm())
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load driver form'))
    } finally {
      setLoading(false)
    }
  }, [auth, driverId])

  useEffect(() => {
    void load()
  }, [load])

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.employeeId) {
      toast.danger('Select an employee')
      return
    }
    setSaving(true)
    try {
      const payload = toPayload(form)
      if (isEdit && driverId) {
        const updated = await tmsDriversApi.update(driverId, payload)
        toast.success(`${updated.code} updated`)
        void navigate(`/tms/drivers/${updated.id}`)
      } else {
        const created = await tmsDriversApi.create({ ...payload, organisationId: orgId })
        toast.success(`Driver ${created.code} created`)
        void navigate(`/tms/drivers/${created.id}`)
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState label="Loading…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const backTo = isEdit && driverId ? `/tms/drivers/${driverId}` : '/tms/drivers'

  return (
    <section className="space-y-4">
      <BackNav to={backTo} label={isEdit ? 'Back to driver' : 'Back to drivers'} />
      <PageHeader
        title={isEdit ? `Edit ${driver?.code ?? 'driver'}` : 'Register driver'}
        subtitle="Link an HR employee, capture license category/expiry, availability and working-hour limits used by trip assignment."
      />

      <FormPage onSubmit={submit}>
        <FormSection
          title="Employee"
          description="The driver must be an active employee with a system account."
        >
          <FormGrid>
            {isEdit && driver ? (
              <Field label="Code">
                <Input value={driver.code} disabled />
              </Field>
            ) : (
              <Field label="Code">
                <Input value="Auto DRV-#####" disabled />
              </Field>
            )}
            <Field label="Employee" required>
              <Select
                value={form.employeeId}
                onChange={(e) => patch('employeeId', e.target.value)}
                options={[
                  { value: '', label: 'Select employee…' },
                  ...employeeOptions,
                ]}
              />
            </Field>
          </FormGrid>

          {selectedEmployee || driver ? (
            <div className="mt-4 rounded-md border border-border/70 bg-muted/30 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">
                  {selectedEmployee
                    ? `${selectedEmployee.firstName} ${selectedEmployee.lastName}`
                    : driver?.fullName}
                </p>
                {(selectedEmployee?.userId || driver?.userId) ? (
                  <Badge variant="success" className="text-[10px]">
                    Has account
                  </Badge>
                ) : (
                  <Badge variant="warning" className="text-[10px]">
                    No login account
                  </Badge>
                )}
              </div>
              <dl className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 text-muted-foreground">
                <div>
                  <dt className="text-[10px] uppercase tracking-wide">Employee #</dt>
                  <dd>
                    {selectedEmployee?.employeeNumber || driver?.employeeNumber || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide">Email</dt>
                  <dd>{selectedEmployee?.email || driver?.email || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide">Phone</dt>
                  <dd>
                    {selectedEmployee?.phone ||
                      selectedEmployee?.mobile ||
                      driver?.phone ||
                      '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide">HR profile</dt>
                  <dd>
                    {form.employeeId ? (
                      <Link
                        to={`/employees/${form.employeeId}`}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        Open employee
                      </Link>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}
        </FormSection>

        <FormSection
          title="License information"
          description="Category and expiration are checked when assigning trips."
        >
          <FormGrid>
            <Field label="License number">
              <Input
                value={form.licenseNo}
                onChange={(e) => patch('licenseNo', e.target.value)}
                placeholder="Permit / license ID"
              />
            </Field>
            <Field label="License category">
              <Select
                value={form.licenseClass}
                onChange={(e) => patch('licenseClass', e.target.value as TmsLicenseClass)}
                options={LICENSE_OPTIONS}
              />
            </Field>
            <Field label="License expiration">
              <Input
                type="date"
                value={form.licenseExpiry}
                onChange={(e) => patch('licenseExpiry', e.target.value)}
              />
            </Field>
            <Field label="Medical expiration">
              <Input
                type="date"
                value={form.medicalExpiry}
                onChange={(e) => patch('medicalExpiry', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Availability & working hours" description="Operational status and hour limits for planning.">
          <FormGrid>
            <Field label="Driver availability">
              <Select
                value={form.operationalStatus}
                onChange={(e) => patch('operationalStatus', e.target.value as TmsDriverOpsStatus)}
                options={OPS_OPTIONS}
              />
            </Field>
            <Field label="Active in roster">
              <Select
                value={form.active ? 'true' : 'false'}
                onChange={(e) => patch('active', e.target.value === 'true')}
                options={[
                  { value: 'true', label: 'Active' },
                  { value: 'false', label: 'Inactive' },
                ]}
              />
            </Field>
            <Field label="Home location">
              <Select
                value={form.homeLocationId}
                onChange={(e) => patch('homeLocationId', e.target.value)}
                options={[
                  { value: '', label: 'No home base' },
                  ...locations.map((l) => ({ value: l.id, label: `${l.code} — ${l.name}` })),
                ]}
              />
            </Field>
            <Field label="Max daily hours">
              <Input
                value={form.maxDailyHours}
                onChange={(e) => patch('maxDailyHours', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Max weekly hours">
              <Input
                value={form.maxWeeklyHours}
                onChange={(e) => patch('maxWeeklyHours', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Minimum rest hours">
              <Input
                value={form.restHoursMin}
                onChange={(e) => patch('restHoursMin', e.target.value)}
                inputMode="decimal"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Notes">
          <FormGridFull>
            <Field label="Fleet notes">
              <Textarea
                value={form.notes}
                onChange={(e) => patch('notes', e.target.value)}
                rows={3}
                placeholder="Drive-specific notes only…"
              />
            </Field>
          </FormGridFull>
        </FormSection>

        <FormActions>
          <Button type="button" variant="secondary" onClick={() => void navigate(backTo)}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Register as driver'}
          </Button>
        </FormActions>
      </FormPage>
    </section>
  )
}
