import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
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
  tmsShipmentsApi,
  type TmsLocation,
  type TmsMode,
  type TmsServiceType,
  type TmsShipment,
  type TmsTransportRequest,
} from './tms.api'
import { datetimeLocalToIso, hasCargoCapacity, toDatetimeLocalValue } from './tms.helpers'

const SERVICE_OPTIONS: { value: TmsServiceType; label: string }[] = [
  { value: 'STANDARD', label: 'Standard' },
  { value: 'EXPRESS', label: 'Express' },
  { value: 'SAME_DAY', label: 'Same day' },
  { value: 'SCHEDULED', label: 'Scheduled' },
]

type FormState = {
  title: string
  requestId: string
  originLocationId: string
  destLocationId: string
  modeId: string
  serviceType: TmsServiceType
  weightKg: string
  volumeM3: string
  packageCount: string
  palletCount: string
  hazmat: boolean
  temperatureMinC: string
  temperatureMaxC: string
  cargoDescription: string
  customerReference: string
  pickupWindowStart: string
  pickupWindowEnd: string
  deliveryWindowStart: string
  deliveryWindowEnd: string
  declaredValue: string
  specialInstructions: string
  notes: string
}

const emptyForm = (): FormState => ({
  title: '',
  requestId: '',
  originLocationId: '',
  destLocationId: '',
  modeId: '',
  serviceType: 'STANDARD',
  weightKg: '',
  volumeM3: '',
  packageCount: '',
  palletCount: '',
  hazmat: false,
  temperatureMinC: '',
  temperatureMaxC: '',
  cargoDescription: '',
  customerReference: '',
  pickupWindowStart: '',
  pickupWindowEnd: '',
  deliveryWindowStart: '',
  deliveryWindowEnd: '',
  declaredValue: '',
  specialInstructions: '',
  notes: '',
})

function fromShipment(s: TmsShipment): FormState {
  return {
    title: s.title || '',
    requestId: s.requestId || '',
    originLocationId: s.originLocationId,
    destLocationId: s.destLocationId,
    modeId: s.modeId || '',
    serviceType: s.serviceType ?? 'STANDARD',
    weightKg: s.weightKg != null ? String(s.weightKg) : '',
    volumeM3: s.volumeM3 != null ? String(s.volumeM3) : '',
    packageCount: String(s.packageCount ?? 0),
    palletCount: String(s.palletCount ?? 0),
    hazmat: s.hazmat ?? false,
    temperatureMinC: s.temperatureMinC != null ? String(s.temperatureMinC) : '',
    temperatureMaxC: s.temperatureMaxC != null ? String(s.temperatureMaxC) : '',
    cargoDescription: s.cargoDescription || '',
    customerReference: s.customerReference || '',
    pickupWindowStart: toDatetimeLocalValue(s.pickupWindowStart),
    pickupWindowEnd: toDatetimeLocalValue(s.pickupWindowEnd),
    deliveryWindowStart: toDatetimeLocalValue(s.deliveryWindowStart),
    deliveryWindowEnd: toDatetimeLocalValue(s.deliveryWindowEnd),
    declaredValue: s.declaredValue ? String(s.declaredValue) : '',
    specialInstructions: s.specialInstructions || '',
    notes: s.notes || '',
  }
}

function prefillFromRequest(r: TmsTransportRequest, base: FormState): FormState {
  return {
    ...base,
    requestId: r.id,
    title: r.title || base.title || '',
    originLocationId: r.originLocationId || base.originLocationId,
    destLocationId: r.destLocationId || base.destLocationId,
    modeId: r.modeId || base.modeId,
    serviceType: r.serviceType ?? base.serviceType,
    cargoDescription: r.cargoDescription || base.cargoDescription,
    weightKg: r.estimatedWeightKg != null ? String(r.estimatedWeightKg) : base.weightKg,
    volumeM3: r.estimatedVolumeM3 != null ? String(r.estimatedVolumeM3) : base.volumeM3,
    packageCount:
      r.estimatedPackages != null && r.estimatedPackages > 0
        ? String(r.estimatedPackages)
        : base.packageCount || '1',
    palletCount: r.palletCount != null ? String(r.palletCount) : base.palletCount || '0',
    hazmat: r.hazmat ?? base.hazmat,
    customerReference: r.reference || base.customerReference,
    notes: r.notes || base.notes,
    specialInstructions: r.temperatureControlled
      ? base.specialInstructions || 'Temperature controlled cargo'
      : base.specialInstructions,
    pickupWindowStart: r.scheduledAt
      ? toDatetimeLocalValue(r.scheduledAt)
      : base.pickupWindowStart,
    deliveryWindowEnd: r.dueAt ? toDatetimeLocalValue(r.dueAt) : base.deliveryWindowEnd,
  }
}

type NumParse = { ok: true; value: number } | { ok: false; error: string }

function parseOptionalNumber(v: string, label: string): NumParse | { ok: true; value: null } {
  const t = v.trim()
  if (!t) return { ok: true, value: null }
  const n = Number(t)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number` }
  return { ok: true, value: n }
}

function parseNonNegNumber(v: string, label: string): NumParse {
  const t = v.trim()
  if (!t) return { ok: true, value: 0 }
  const n = Number(t)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number` }
  if (n < 0) return { ok: false, error: `${label} must be ≥ 0` }
  return { ok: true, value: n }
}

function parsePositiveInt(v: string, label: string, fallback = 1): NumParse {
  const t = v.trim()
  if (!t) return { ok: true, value: fallback }
  const n = Number(t)
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    return { ok: false, error: `${label} must be a whole number` }
  }
  if (n < 1) return { ok: false, error: `${label} must be ≥ 1` }
  return { ok: true, value: n }
}

function parseNonNegInt(v: string, label: string): NumParse {
  const t = v.trim()
  if (!t) return { ok: true, value: 0 }
  const n = Number(t)
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    return { ok: false, error: `${label} must be a whole number` }
  }
  if (n < 0) return { ok: false, error: `${label} must be ≥ 0` }
  return { ok: true, value: n }
}

function patchNumber(value: string, mode: 'decimal' | 'int'): string {
  if (value === '') return ''
  if (mode === 'decimal' && /^-?\d*\.?\d*$/.test(value)) return value
  if (mode === 'int' && /^-?\d*$/.test(value)) return value
  return value.replace(mode === 'int' ? /[^\d-]/g : /[^\d.-]/g, '')
}

export function TmsShipmentFormPage() {
  const { shipmentId } = useParams<{ shipmentId: string }>()
  const isEdit = Boolean(shipmentId)
  const [searchParams] = useSearchParams()
  const preselectedRequestId = searchParams.get('requestId') || ''
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [shipment, setShipment] = useState<TmsShipment | null>(null)
  const [requests, setRequests] = useState<TmsTransportRequest[]>([])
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
      const [locs, modeList, requestList] = await Promise.all([
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
        tmsModesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsRequestsApi.list({ organisationId: org.id }),
      ])
      setLocations(locs)
      setModes(modeList)
      setRequests(requestList)

      if (shipmentId) {
        const existing = await tmsShipmentsApi.get(shipmentId)
        if (existing.status !== 'DRAFT') {
          toast.danger('Only draft shipments can be edited')
          void navigate(`/tms/shipments/${existing.id}`)
          return
        }
        setShipment(existing)
        setForm(fromShipment(existing))
      } else {
        setShipment(null)
        let next = emptyForm()
        if (modeList[0]) next.modeId = modeList[0].id
        const reqId = preselectedRequestId
        if (reqId) {
          next.requestId = reqId
          try {
            const req = await tmsRequestsApi.get(reqId)
            next = prefillFromRequest(req, next)
          } catch {
            /* keep partial */
          }
        }
        setForm(next)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth, navigate, preselectedRequestId, shipmentId, toast])

  useEffect(() => {
    void load()
  }, [load])

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function onRequestChange(requestId: string) {
    patch('requestId', requestId)
    if (!requestId) return
    try {
      const req = await tmsRequestsApi.get(requestId)
      setForm((prev) => prefillFromRequest(req, prev))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load request'))
    }
  }

  const locationOptions = locations.map((l) => ({
    value: l.id,
    label: `${l.code} — ${l.name}`,
  }))

  const requestOptions = requests.map((r) => ({
    value: r.id,
    label: `${r.number} — ${r.title || 'Untitled'}`,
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
    const weight = parseNonNegNumber(form.weightKg, 'Weight')
    const volume = parseNonNegNumber(form.volumeM3, 'Volume')
    const packages = parsePositiveInt(form.packageCount, 'Packages')
    const pallets = parseNonNegInt(form.palletCount, 'Pallets')
    const declared = parseNonNegNumber(form.declaredValue, 'Declared value')
    const tempMin = parseOptionalNumber(form.temperatureMinC, 'Temp. min')
    const tempMax = parseOptionalNumber(form.temperatureMaxC, 'Temp. max')
    for (const field of [weight, volume, packages, pallets, declared, tempMin, tempMax]) {
      if (!field.ok) {
        toast.danger(field.error)
        return
      }
    }
    const w = (weight as { ok: true; value: number }).value
    const v = (volume as { ok: true; value: number }).value
    const pal = (pallets as { ok: true; value: number }).value
    if (w <= 0 && v <= 0 && pal <= 0) {
      toast.danger('Enter weight, volume or pallets so the shipment is not empty')
      return
    }
    if (
      tempMin.ok &&
      tempMax.ok &&
      tempMin.value != null &&
      tempMax.value != null &&
      tempMin.value > tempMax.value
    ) {
      toast.danger('Temp. min cannot be greater than temp. max')
      return
    }
    setSaving(true)
    try {
      const payload = {
        requestId: form.requestId || null,
        title: form.title.trim() || undefined,
        notes: form.notes.trim() || undefined,
        originLocationId: form.originLocationId,
        destLocationId: form.destLocationId,
        modeId: form.modeId || null,
        serviceType: form.serviceType,
        weightKg: (weight as { ok: true; value: number }).value,
        volumeM3: (volume as { ok: true; value: number }).value,
        packageCount: (packages as { ok: true; value: number }).value,
        palletCount: (pallets as { ok: true; value: number }).value,
        hazmat: form.hazmat,
        temperatureMinC: (tempMin as { ok: true; value: number | null }).value,
        temperatureMaxC: (tempMax as { ok: true; value: number | null }).value,
        cargoDescription: form.cargoDescription.trim() || undefined,
        specialInstructions: form.specialInstructions.trim() || undefined,
        pickupWindowStart: datetimeLocalToIso(form.pickupWindowStart) ?? null,
        pickupWindowEnd: datetimeLocalToIso(form.pickupWindowEnd) ?? null,
        deliveryWindowStart: datetimeLocalToIso(form.deliveryWindowStart) ?? null,
        deliveryWindowEnd: datetimeLocalToIso(form.deliveryWindowEnd) ?? null,
        declaredValue: (declared as { ok: true; value: number }).value,
      }
      if (isEdit && shipmentId) {
        const updated = await tmsShipmentsApi.update(shipmentId, payload)
        toast.success(`${updated.number} updated`)
        void navigate(`/tms/shipments/${updated.id}`)
      } else {
        const created = await tmsShipmentsApi.create({ ...payload, organisationId: orgId })
        toast.success(`Shipment ${created.number} created`)
        void navigate(`/tms/shipments/${created.id}`)
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  const backTo = form.requestId
    ? `/tms/shipments?requestId=${form.requestId}`
    : '/tms/shipments'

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
      <BackNav to={backTo} label="Shipments" />
      <PageHeader
        title={isEdit ? `Edit ${shipment?.number ?? 'shipment'}` : 'New shipment'}
        subtitle="Linked requests prefill route, cargo, capacity and windows. Number and reference stay auto-generated."
      />

      {form.requestId &&
      !hasCargoCapacity({
        cargoDescription: form.cargoDescription,
        weightKg: Number(form.weightKg) || 0,
        volumeM3: Number(form.volumeM3) || 0,
        packageCount: Number(form.packageCount) || 0,
        palletCount: Number(form.palletCount) || 0,
      }) ? (
        <div className="rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2.5 text-sm text-amber-950">
          The linked request has no cargo estimates. Fill cargo description and at least weight,
          volume or pallets before saving.
        </div>
      ) : null}

      <FormPage onSubmit={submit}>
        <FormSection title="Identity">
          <FormGrid>
            {isEdit && shipment ? (
              <Field label="Number">
                <Input value={shipment.number} disabled />
              </Field>
            ) : (
              <Field label="Number">
                <Input value="Auto SHP-#####" disabled />
              </Field>
            )}
            {isEdit && shipment ? (
              <Field label="Customer reference">
                <Input value={shipment.customerReference || '—'} disabled />
              </Field>
            ) : (
              <Field label="Customer reference">
                <Input value="Auto REF-SHP-##### (or from request)" disabled />
              </Field>
            )}
            <Field label="Title">
              <Input
                value={form.title}
                onChange={(e) => patch('title', e.target.value)}
                placeholder="Optional — auto from route"
              />
            </Field>
            <Field label="Linked request" className="sm:col-span-2">
              <Select
                value={form.requestId}
                onChange={(e) => void onRequestChange(e.target.value)}
                options={[{ value: '', label: '— No request —' }, ...requestOptions]}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Route & mode">
          <FormGrid>
            <Field label="Origin" required>
              <Select
                value={form.originLocationId}
                onChange={(e) => patch('originLocationId', e.target.value)}
                options={[{ value: '', label: '—' }, ...locationOptions]}
              />
            </Field>
            <Field label="Destination" required>
              <Select
                value={form.destLocationId}
                onChange={(e) => patch('destLocationId', e.target.value)}
                options={[{ value: '', label: '—' }, ...locationOptions]}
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
            <Field label="Service type">
              <Select
                value={form.serviceType}
                onChange={(e) => patch('serviceType', e.target.value as TmsServiceType)}
                options={SERVICE_OPTIONS}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Cargo & capacity">
          <FormGridFull>
            <Field label="Cargo description" required>
              <Textarea
                value={form.cargoDescription}
                onChange={(e) => patch('cargoDescription', e.target.value)}
                rows={2}
                placeholder="What is being shipped?"
              />
            </Field>
          </FormGridFull>
          <FormGrid>
            <Field label="Weight (kg)">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.001"
                value={form.weightKg}
                onChange={(e) => patch('weightKg', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
            <Field label="Volume (m³)">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.001"
                value={form.volumeM3}
                onChange={(e) => patch('volumeM3', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
            <Field label="Packages">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={form.packageCount}
                onChange={(e) => patch('packageCount', patchNumber(e.target.value, 'int'))}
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
            <Field label="Temp. min (°C)">
              <Input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.temperatureMinC}
                onChange={(e) => patch('temperatureMinC', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
            <Field label="Temp. max (°C)">
              <Input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.temperatureMaxC}
                onChange={(e) => patch('temperatureMaxC', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
          </FormGrid>
          <div className="mt-3">
            <Checkbox checked={form.hazmat} onChange={(e) => patch('hazmat', e.target.checked)}>
              Hazmat
            </Checkbox>
          </div>
        </FormSection>

        <FormSection title="Commercial & windows">
          <FormGrid>
            <Field label="Declared value">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={form.declaredValue}
                onChange={(e) => patch('declaredValue', patchNumber(e.target.value, 'decimal'))}
              />
            </Field>
            <Field label="Pickup window start">
              <Input
                type="datetime-local"
                value={form.pickupWindowStart}
                onChange={(e) => patch('pickupWindowStart', e.target.value)}
              />
            </Field>
            <Field label="Pickup window end">
              <Input
                type="datetime-local"
                value={form.pickupWindowEnd}
                onChange={(e) => patch('pickupWindowEnd', e.target.value)}
              />
            </Field>
            <Field label="Delivery window start">
              <Input
                type="datetime-local"
                value={form.deliveryWindowStart}
                onChange={(e) => patch('deliveryWindowStart', e.target.value)}
              />
            </Field>
            <Field label="Delivery window end">
              <Input
                type="datetime-local"
                value={form.deliveryWindowEnd}
                onChange={(e) => patch('deliveryWindowEnd', e.target.value)}
              />
            </Field>
          </FormGrid>
          <FormGridFull>
            <Field label="Special instructions">
              <Textarea
                value={form.specialInstructions}
                onChange={(e) => patch('specialInstructions', e.target.value)}
                rows={2}
              />
            </Field>
          </FormGridFull>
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