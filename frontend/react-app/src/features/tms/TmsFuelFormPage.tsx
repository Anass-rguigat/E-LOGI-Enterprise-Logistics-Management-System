import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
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
import { BackNav } from '@/shared/components/BackNav'
import { FormGridFull } from '@/shared/components/FormGrid'
import { FormActions, FormGrid, FormPage, FormSection } from '@/shared/components/FormSection'
import {
  tmsDriversApi,
  tmsFuelApi,
  tmsVehiclesApi,
  type TmsDriver,
  type TmsFuelRecord,
  type TmsFuelRecordPayload,
  type TmsFuelType,
  type TmsVehicle,
} from './tms.api'

const FUEL_OPTIONS: { value: TmsFuelType; label: string }[] = [
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'PETROL', label: 'Petrol' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'CNG', label: 'CNG' },
  { value: 'OTHER', label: 'Other' },
]

type FormState = {
  vehicleId: string
  driverId: string
  fueledAt: string
  quantityL: string
  unitPrice: string
  currency: string
  odometerKm: string
  fuelType: TmsFuelType
  stationName: string
  fullTank: boolean
  notes: string
}

function toLocalInput(iso?: string | null) {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInput(value: string) {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

const emptyForm = (): FormState => ({
  vehicleId: '',
  driverId: '',
  fueledAt: toLocalInput(),
  quantityL: '',
  unitPrice: '',
  currency: 'MAD',
  odometerKm: '',
  fuelType: 'DIESEL',
  stationName: '',
  fullTank: true,
  notes: '',
})

function fromRecord(r: TmsFuelRecord): FormState {
  return {
    vehicleId: r.vehicleId,
    driverId: r.driverId || '',
    fueledAt: toLocalInput(r.fueledAt),
    quantityL: String(r.quantityL ?? ''),
    unitPrice: String(r.unitPrice ?? ''),
    currency: r.currency || 'MAD',
    odometerKm: String(r.odometerKm ?? ''),
    fuelType: r.fuelType || 'DIESEL',
    stationName: r.stationName || '',
    fullTank: r.fullTank,
    notes: r.notes || '',
  }
}

function num(v: string): number | undefined {
  const t = v.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

export function TmsFuelFormPage() {
  const { recordId } = useParams<{ recordId: string }>()
  const isEdit = Boolean(recordId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [drivers, setDrivers] = useState<TmsDriver[]>([])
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
      const [vehicleList, driverList] = await Promise.all([
        tmsVehiclesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsDriversApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setVehicles(vehicleList)
      setDrivers(driverList)
      if (recordId) {
        setForm(fromRecord(await tmsFuelApi.get(recordId)))
      } else {
        const next = emptyForm()
        if (vehicleList[0]) {
          next.vehicleId = vehicleList[0].id
          next.fuelType = vehicleList[0].fuelType || 'DIESEL'
          next.odometerKm = String(vehicleList[0].odometerKm ?? 0)
        }
        setForm(next)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load fuel form'))
    } finally {
      setLoading(false)
    }
  }, [auth, recordId])

  useEffect(() => {
    void load()
  }, [load])

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function onVehicleChange(id: string) {
    const v = vehicles.find((x) => x.id === id)
    setForm((prev) => ({
      ...prev,
      vehicleId: id,
      fuelType: v?.fuelType || prev.fuelType,
      odometerKm: v ? String(v.odometerKm ?? prev.odometerKm) : prev.odometerKm,
    }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const quantityL = num(form.quantityL)
    const odometerKm = num(form.odometerKm)
    if (!form.vehicleId) {
      toast.danger('Select a vehicle')
      return
    }
    if (quantityL == null || quantityL <= 0) {
      toast.danger('Fuel quantity must be greater than 0')
      return
    }
    if (odometerKm == null || odometerKm < 0) {
      toast.danger('Mileage at refueling is required')
      return
    }
    const payload: TmsFuelRecordPayload = {
      vehicleId: form.vehicleId,
      driverId: form.driverId || null,
      fueledAt: fromLocalInput(form.fueledAt) || null,
      quantityL,
      unitPrice: num(form.unitPrice) ?? 0,
      currency: form.currency.trim() || 'MAD',
      odometerKm,
      fuelType: form.fuelType,
      stationName: form.stationName.trim() || undefined,
      fullTank: form.fullTank,
      notes: form.notes.trim() || undefined,
    }
    setSaving(true)
    try {
      if (isEdit && recordId) {
        await tmsFuelApi.update(recordId, payload)
        toast.success('Fuel record updated')
      } else {
        await tmsFuelApi.create({ ...payload, organisationId: orgId })
        toast.success('Fuel record created')
      }
      void navigate('/tms/fuel')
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

  const estimated =
    (num(form.quantityL) ?? 0) * (num(form.unitPrice) ?? 0)

  return (
    <section className="space-y-4">
      <BackNav to="/tms/fuel" label="Back to fuel" />
      <PageHeader
        title={isEdit ? 'Edit fuel record' : 'Log refueling'}
        subtitle="Capture quantity, cost and odometer. Full-tank fill-ups compute consumption vs the previous record."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Refuel event" description="Vehicle, time and station.">
          <FormGrid>
            <Field label="Vehicle" required>
              <Select
                value={form.vehicleId}
                onChange={(e) => onVehicleChange(e.target.value)}
                options={[
                  { value: '', label: 'Select vehicle…' },
                  ...vehicles.map((v) => ({
                    value: v.id,
                    label: `${v.code} · ${v.plateNumber}`,
                  })),
                ]}
                disabled={isEdit}
              />
            </Field>
            <Field label="Driver (optional)">
              <Select
                value={form.driverId}
                onChange={(e) => patch('driverId', e.target.value)}
                options={[
                  { value: '', label: 'No driver linked' },
                  ...drivers.map((d) => ({
                    value: d.id,
                    label: `${d.code} · ${d.fullName}`,
                  })),
                ]}
              />
            </Field>
            <Field label="Fueled at">
              <Input
                type="datetime-local"
                value={form.fueledAt}
                onChange={(e) => patch('fueledAt', e.target.value)}
              />
            </Field>
            <Field label="Station">
              <Input
                value={form.stationName}
                onChange={(e) => patch('stationName', e.target.value)}
                placeholder="Station name"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Quantity, cost & mileage" description="Used for consumption and cost reports.">
          <FormGrid>
            <Field label="Fuel quantity (L)" required>
              <Input
                value={form.quantityL}
                onChange={(e) => patch('quantityL', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Unit price">
              <Input
                value={form.unitPrice}
                onChange={(e) => patch('unitPrice', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Currency">
              <Input value={form.currency} onChange={(e) => patch('currency', e.target.value)} />
            </Field>
            <Field label="Estimated cost">
              <Input value={estimated.toFixed(2)} disabled />
            </Field>
            <Field label="Mileage at refueling (km)" required>
              <Input
                value={form.odometerKm}
                onChange={(e) => patch('odometerKm', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Fuel type">
              <Select
                value={form.fuelType}
                onChange={(e) => patch('fuelType', e.target.value as TmsFuelType)}
                options={FUEL_OPTIONS}
              />
            </Field>
            <Field label="Full tank">
              <Select
                value={form.fullTank ? 'true' : 'false'}
                onChange={(e) => patch('fullTank', e.target.value === 'true')}
                options={[
                  { value: 'true', label: 'Yes — compute consumption' },
                  { value: 'false', label: 'No — partial fill' },
                ]}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Notes">
          <FormGridFull>
            <Field label="Notes">
              <Textarea
                value={form.notes}
                onChange={(e) => patch('notes', e.target.value)}
                rows={3}
                placeholder="Invoice ref, pump number…"
              />
            </Field>
          </FormGridFull>
        </FormSection>

        <FormActions>
          <Button type="button" variant="secondary" onClick={() => void navigate('/tms/fuel')}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Save fuel record'}
          </Button>
        </FormActions>
      </FormPage>
    </section>
  )
}
