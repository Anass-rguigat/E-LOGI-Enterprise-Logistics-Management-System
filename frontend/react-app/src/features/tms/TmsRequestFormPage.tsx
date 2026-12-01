import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  Checkbox,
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
import { BackNav } from '@/shared/components/BackNav'
import { FormGridFull } from '@/shared/components/FormGrid'
import { FormActions, FormGrid, FormPage, FormSection } from '@/shared/components/FormSection'
import {
  tmsLocationsApi,
  tmsModesApi,
  tmsRequestsApi,
  type TmsLocation,
  type TmsMode,
  type TmsPriority,
  type TmsServiceType,
  type TmsTransportRequest,
} from './tms.api'
import { datetimeLocalToIso, toDatetimeLocalValue } from './tms.helpers'

const PRIORITY_OPTIONS: { value: TmsPriority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
]

const SERVICE_OPTIONS: { value: TmsServiceType; label: string }[] = [
  { value: 'STANDARD', label: 'Standard' },
  { value: 'EXPRESS', label: 'Express' },
  { value: 'SAME_DAY', label: 'Same day' },
  { value: 'SCHEDULED', label: 'Scheduled' },
]

type FormState = {
  title: string
  priority: TmsPriority
  serviceType: TmsServiceType
  modeId: string
  reference: string
  originLocationId: string
  destLocationId: string
  scheduledAt: string
  dueAt: string
  customerName: string
  contactName: string
  contactPhone: string
  cargoDescription: string
  estimatedWeightKg: string
  estimatedVolumeM3: string
  estimatedPackages: string
  palletCount: string
  hazmat: boolean
  temperatureControlled: boolean
  notes: string
}

const emptyForm = (): FormState => ({
  title: '',
  priority: 'NORMAL',
  serviceType: 'STANDARD',
  modeId: '',
  reference: '',
  originLocationId: '',
  destLocationId: '',
  scheduledAt: '',
  dueAt: '',
  customerName: '',
  contactName: '',
  contactPhone: '',
  cargoDescription: '',
  estimatedWeightKg: '',
  estimatedVolumeM3: '',
  estimatedPackages: '',
  palletCount: '',
  hazmat: false,
  temperatureControlled: false,
  notes: '',
})

function fromRequest(r: TmsTransportRequest): FormState {
  return {
    title: r.title || '',
    priority: r.priority ?? 'NORMAL',
    serviceType: r.serviceType ?? 'STANDARD',
    modeId: r.modeId || '',
    reference: r.reference || '',
    originLocationId: r.originLocationId || '',
    destLocationId: r.destLocationId || '',
    scheduledAt: toDatetimeLocalValue(r.scheduledAt),
    dueAt: toDatetimeLocalValue(r.dueAt),
    customerName: r.customerName || '',
    contactName: r.contactName || '',
    contactPhone: r.contactPhone || '',
    cargoDescription: r.cargoDescription || '',
    estimatedWeightKg: r.estimatedWeightKg ? String(r.estimatedWeightKg) : '',
    estimatedVolumeM3: r.estimatedVolumeM3 ? String(r.estimatedVolumeM3) : '',
    estimatedPackages: r.estimatedPackages ? String(r.estimatedPackages) : '',
    palletCount: r.palletCount ? String(r.palletCount) : '',
    hazmat: r.hazmat ?? false,
    temperatureControlled: r.temperatureControlled ?? false,
    notes: r.notes || '',
  }
}

type NumParse = { ok: true; value: number } | { ok: false; error: string }

function parseNonNegNumber(v: string, label: string): NumParse {
  const t = v.trim()
  if (!t) return { ok: true, value: 0 }
  const n = Number(t)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number` }
  if (n < 0) return { ok: false, error: `${label} must be ≥ 0` }
  return { ok: true, value: n }
}

function parseNonNegInt(v: string, label: string): NumParse {
  const parsed = parseNonNegNumber(v, label)
  if (!parsed.ok) return parsed
  if (!Number.isInteger(parsed.value)) return { ok: false, error: `${label} must be a whole number` }
  return parsed
}

function patchNumber(
  value: string,
  mode: 'decimal' | 'int',
): string {
  if (value === '') return ''
  // Allow typing intermediate values like "" or "1." for decimals
  if (mode === 'decimal' && /^-?\d*\.?\d*$/.test(value)) return value
  if (mode === 'int' && /^-?\d*$/.test(value)) return value
  return value.replace(mode === 'int' ? /[^\d-]/g : /[^\d.-]/g, '')
}

export function TmsRequestFormPage() {
  const { requestId } = useParams<{ requestId: string }>()
  const isEdit = Boolean(requestId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [request, setRequest] = useState<TmsTransportRequest | null>(null)
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [modes, setModes] = useState<TmsMode[]>([])
  const [form, setForm] = useState<FormState>(emptyForm)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [locs, modeList] = await Promise.all([
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
        tmsModesApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setLocations(locs)
      setModes(modeList)
      if (requestId) {
        const existing = await tmsRequestsApi.get(requestId)
        if (existing.status !== 'DRAFT') {
          toast.danger('Only draft requests can be edited')
          void navigate(`/tms/requests/${existing.id}`)
          return
        }
        setRequest(existing)
        setForm(fromRequest(existing))
      } else {
        setRequest(null)
        const next = emptyForm()
        if (modeList[0]) next.modeId = modeList[0].id
        setForm(next)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth, navigate, requestId, toast])

  useEffect(() => {
    void load()
  }, [load])

  const locById = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations])

  const titlePlaceholder = useMemo(() => {
    const o = form.originLocationId ? locById.get(form.originLocationId) : null
    const d = form.destLocationId ? locById.get(form.destLocationId) : null
    if (o && d) return `${o.code} → ${d.code}`
    if (o) return `From ${o.code}`
    if (d) return `To ${d.code}`
    return 'Optional — auto from route'
  }, [form.destLocationId, form.originLocationId, locById])

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const locationOptions = locations.map((l) => ({
    value: l.id,
    label: `${l.code} — ${l.name}`,
  }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!orgId) return
    if (!form.originLocationId || !form.destLocationId) {
      toast.danger('Origin and destination are required')
      return
    }
    if (!form.cargoDescription.trim()) {
      toast.danger('Cargo description is required')
      return
    }
    const weight = parseNonNegNumber(form.estimatedWeightKg, 'Est. weight')
    const volume = parseNonNegNumber(form.estimatedVolumeM3, 'Est. volume')
    const packages = parseNonNegInt(form.estimatedPackages, 'Est. packages')
    const pallets = parseNonNegInt(form.palletCount, 'Pallets')
    for (const field of [weight, volume, packages, pallets]) {
      if (!field.ok) {
        toast.danger(field.error)
        return
      }
    }
    const w = (weight as { ok: true; value: number }).value
    const v = (volume as { ok: true; value: number }).value
    const p = (packages as { ok: true; value: number }).value
    const pal = (pallets as { ok: true; value: number }).value
    if (w <= 0 && v <= 0 && p <= 0 && pal <= 0) {
      toast.danger('Enter at least one estimate: weight, volume, packages or pallets')
      return
    }
    setSaving(true)
    try {
      const payload = {
        title: form.title.trim() || undefined,
        priority: form.priority,
        serviceType: form.serviceType,
        modeId: form.modeId || null,
        originLocationId: form.originLocationId || null,
        destLocationId: form.destLocationId || null,
        scheduledAt: datetimeLocalToIso(form.scheduledAt) ?? null,
        dueAt: datetimeLocalToIso(form.dueAt) ?? null,
        customerName: form.customerName.trim() || undefined,
        contactName: form.contactName.trim() || undefined,
        contactPhone: form.contactPhone.trim() || undefined,
        cargoDescription: form.cargoDescription.trim() || undefined,
        estimatedWeightKg: (weight as { ok: true; value: number }).value,
        estimatedVolumeM3: (volume as { ok: true; value: number }).value,
        estimatedPackages: (packages as { ok: true; value: number }).value,
        palletCount: (pallets as { ok: true; value: number }).value,
        hazmat: form.hazmat,
        temperatureControlled: form.temperatureControlled,
        notes: form.notes.trim() || undefined,
      }
      if (isEdit && requestId) {
        const updated = await tmsRequestsApi.update(requestId, payload)
        toast.success(`${updated.number} updated`)
        void navigate(`/tms/requests/${updated.id}`)
      } else {
        const created = await tmsRequestsApi.create({ ...payload, organisationId: orgId })
        toast.success(`Request ${created.number} created`)
        void navigate(`/tms/requests/${created.id}`)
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

  return (
    <section className="space-y-4">
      <BackNav to="/tms/requests" label="Requests" />
      <PageHeader
        title={isEdit ? `Edit ${request?.number ?? 'request'}` : 'New transport request'}
        subtitle="Number and reference are generated automatically (TTR-##### / REF-TTR-#####). Title defaults from the route."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Identity" description="Priority and service — number & reference are system-assigned.">
          <FormGrid>
            {isEdit && request ? (
              <Field label="Number">
                <Input value={request.number} disabled />
              </Field>
            ) : (
              <Field label="Number">
                <Input value="Auto TTR-#####" disabled />
              </Field>
            )}
            {isEdit && request ? (
              <Field label="Reference">
                <Input value={request.reference || form.reference || '—'} disabled />
              </Field>
            ) : (
              <Field label="Reference">
                <Input value="Auto REF-TTR-#####" disabled />
              </Field>
            )}
            <Field label="Title">
              <Input
                value={form.title}
                onChange={(e) => patch('title', e.target.value)}
                placeholder={titlePlaceholder}
              />
            </Field>
            <Field label="Priority">
              <Select
                value={form.priority}
                onChange={(e) => patch('priority', e.target.value as TmsPriority)}
                options={PRIORITY_OPTIONS}
              />
            </Field>
            <Field label="Service type">
              <Select
                value={form.serviceType}
                onChange={(e) => patch('serviceType', e.target.value as TmsServiceType)}
                options={SERVICE_OPTIONS}
              />
            </Field>
            <Field label="Transport mode">
              <Select
                value={form.modeId}
                onChange={(e) => patch('modeId', e.target.value)}
                options={[
                  { value: '', label: '—' },
                  ...modes.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` })),
                ]}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Route" description="Origin, destination and timing.">
          <FormGrid>
            <Field label="Origin">
              <Select
                value={form.originLocationId}
                onChange={(e) => patch('originLocationId', e.target.value)}
                options={[{ value: '', label: '—' }, ...locationOptions]}
              />
            </Field>
            <Field label="Destination">
              <Select
                value={form.destLocationId}
                onChange={(e) => patch('destLocationId', e.target.value)}
                options={[{ value: '', label: '—' }, ...locationOptions]}
              />
            </Field>
            <Field label="Scheduled">
              <Input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => patch('scheduledAt', e.target.value)}
              />
            </Field>
            <Field label="Due">
              <Input
                type="datetime-local"
                value={form.dueAt}
                onChange={(e) => patch('dueAt', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Customer & contact">
          <FormGrid>
            <Field label="Customer">
              <Input
                value={form.customerName}
                onChange={(e) => patch('customerName', e.target.value)}
              />
            </Field>
            <Field label="Contact name">
              <Input value={form.contactName} onChange={(e) => patch('contactName', e.target.value)} />
            </Field>
            <Field label="Contact phone">
              <Input
                value={form.contactPhone}
                onChange={(e) => patch('contactPhone', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection
          title="Cargo"
          description="Required for planning — description plus at least one quantity (weight, volume, packages or pallets)."
        >
          <FormGridFull>
            <Field label="Cargo description" required>
              <Textarea
                value={form.cargoDescription}
                onChange={(e) => patch('cargoDescription', e.target.value)}
                rows={2}
                placeholder="e.g. 20 pallets dry goods"
              />
            </Field>
          </FormGridFull>
          <FormGrid>
            <Field label="Est. weight (kg)">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.001"
                value={form.estimatedWeightKg}
                onChange={(e) => patch('estimatedWeightKg', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
            <Field label="Est. volume (m³)">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.001"
                value={form.estimatedVolumeM3}
                onChange={(e) => patch('estimatedVolumeM3', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
            <Field label="Est. packages">
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.estimatedPackages}
                onChange={(e) => patch('estimatedPackages', patchNumber(e.target.value, 'int'))}
              />
            </Field>
            <Field label="Pallets">
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.palletCount}
                onChange={(e) => patch('palletCount', patchNumber(e.target.value, 'int'))}
              />
            </Field>
          </FormGrid>
          <div className="mt-3 flex flex-wrap gap-4">
            <Checkbox checked={form.hazmat} onChange={(e) => patch('hazmat', e.target.checked)}>
              Hazmat
            </Checkbox>
            <Checkbox
              checked={form.temperatureControlled}
              onChange={(e) => patch('temperatureControlled', e.target.checked)}
            >
              Temperature controlled
            </Checkbox>
          </div>
        </FormSection>

        <FormSection title="Notes">
          <FormGridFull>
            <Field label="Internal notes">
              <Textarea value={form.notes} onChange={(e) => patch('notes', e.target.value)} rows={3} />
            </Field>
          </FormGridFull>
        </FormSection>

        <FormActions>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save draft' : 'Create draft'}
          </Button>
        </FormActions>
      </FormPage>
    </section>
  )
}