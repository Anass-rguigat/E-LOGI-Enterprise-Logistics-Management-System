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
  tmsLocationsApi,
  tmsModesApi,
  tmsVehiclesApi,
  type TmsFuelType,
  type TmsLocation,
  type TmsGpsProvider,
  type TmsMode,
  type TmsVehicle,
  type TmsVehicleOpsStatus,
  type TmsVehiclePayload,
  type TmsVehicleType,
} from './tms.api'

const TYPE_OPTIONS: { value: TmsVehicleType; label: string }[] = [
  { value: 'TRUCK', label: 'Truck' },
  { value: 'VAN', label: 'Van' },
  { value: 'TRAILER', label: 'Trailer' },
  { value: 'REEFER', label: 'Reefer' },
  { value: 'TANKER', label: 'Tanker' },
  { value: 'PICKUP', label: 'Pickup' },
  { value: 'OTHER', label: 'Other' },
]

const FUEL_OPTIONS: { value: TmsFuelType; label: string }[] = [
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'PETROL', label: 'Petrol' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'CNG', label: 'CNG' },
  { value: 'OTHER', label: 'Other' },
]

const OPS_OPTIONS: { value: TmsVehicleOpsStatus; label: string }[] = [
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'IN_USE', label: 'In use' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'OUT_OF_SERVICE', label: 'Out of service' },
]

type FormState = {
  plateNumber: string
  name: string
  modeId: string
  vehicleType: TmsVehicleType
  make: string
  model: string
  modelYear: string
  vin: string
  color: string
  maxWeightKg: string
  maxVolumeM3: string
  maxPallets: string
  lengthM: string
  widthM: string
  heightM: string
  fuelType: TmsFuelType
  fuelCapacityL: string
  odometerKm: string
  operationalStatus: TmsVehicleOpsStatus
  homeLocationId: string
  insuranceExpiry: string
  registrationExpiry: string
  technicalInspectionExpiry: string
  lastServiceAt: string
  nextServiceAt: string
  gpsDeviceId: string
  gpsProvider: TmsGpsProvider
  notes: string
  active: boolean
}

const emptyForm = (): FormState => ({
  plateNumber: '',
  name: '',
  modeId: '',
  vehicleType: 'TRUCK',
  make: '',
  model: '',
  modelYear: '',
  vin: '',
  color: '',
  maxWeightKg: '10000',
  maxVolumeM3: '40',
  maxPallets: '20',
  lengthM: '13.6',
  widthM: '2.45',
  heightM: '2.7',
  fuelType: 'DIESEL',
  fuelCapacityL: '200',
  odometerKm: '0',
  operationalStatus: 'AVAILABLE',
  homeLocationId: '',
  insuranceExpiry: '',
  registrationExpiry: '',
  technicalInspectionExpiry: '',
  lastServiceAt: '',
  nextServiceAt: '',
  gpsDeviceId: '',
  gpsProvider: 'NONE',
  notes: '',
  active: true,
})

function fromVehicle(v: TmsVehicle): FormState {
  return {
    plateNumber: v.plateNumber,
    name: v.name || '',
    modeId: v.modeId,
    vehicleType: v.vehicleType || 'TRUCK',
    make: v.make || '',
    model: v.model || '',
    modelYear: v.modelYear != null ? String(v.modelYear) : '',
    vin: v.vin || '',
    color: v.color || '',
    maxWeightKg: v.maxWeightKg != null ? String(v.maxWeightKg) : '',
    maxVolumeM3: v.maxVolumeM3 != null ? String(v.maxVolumeM3) : '',
    maxPallets: String(v.maxPallets ?? 0),
    lengthM: v.lengthM != null ? String(v.lengthM) : '',
    widthM: v.widthM != null ? String(v.widthM) : '',
    heightM: v.heightM != null ? String(v.heightM) : '',
    fuelType: v.fuelType || 'DIESEL',
    fuelCapacityL: v.fuelCapacityL != null ? String(v.fuelCapacityL) : '',
    odometerKm: v.odometerKm != null ? String(v.odometerKm) : '',
    operationalStatus: v.operationalStatus || 'AVAILABLE',
    homeLocationId: v.homeLocationId || '',
    insuranceExpiry: v.insuranceExpiry || '',
    registrationExpiry: v.registrationExpiry || '',
    technicalInspectionExpiry: v.technicalInspectionExpiry || '',
    lastServiceAt: v.lastServiceAt || '',
    nextServiceAt: v.nextServiceAt || '',
    gpsDeviceId: v.gpsDeviceId || '',
    gpsProvider: v.gpsProvider || 'NONE',
    notes: v.notes || '',
    active: v.active,
  }
}

function numOrUndef(v: string): number | undefined {
  const t = v.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

function toPayload(form: FormState): TmsVehiclePayload {
  return {
    plateNumber: form.plateNumber.trim(),
    name: form.name.trim() || undefined,
    modeId: form.modeId,
    vehicleType: form.vehicleType,
    make: form.make.trim() || undefined,
    model: form.model.trim() || undefined,
    modelYear: numOrUndef(form.modelYear) ?? null,
    vin: form.vin.trim() || undefined,
    color: form.color.trim() || undefined,
    maxWeightKg: numOrUndef(form.maxWeightKg) ?? 0,
    maxVolumeM3: numOrUndef(form.maxVolumeM3) ?? 0,
    maxPallets: numOrUndef(form.maxPallets) ?? 0,
    lengthM: numOrUndef(form.lengthM) ?? 0,
    widthM: numOrUndef(form.widthM) ?? 0,
    heightM: numOrUndef(form.heightM) ?? 0,
    fuelType: form.fuelType,
    fuelCapacityL: numOrUndef(form.fuelCapacityL) ?? 0,
    odometerKm: numOrUndef(form.odometerKm) ?? 0,
    operationalStatus: form.operationalStatus,
    homeLocationId: form.homeLocationId || null,
    insuranceExpiry: form.insuranceExpiry || null,
    registrationExpiry: form.registrationExpiry || null,
    technicalInspectionExpiry: form.technicalInspectionExpiry || null,
    lastServiceAt: form.lastServiceAt || null,
    nextServiceAt: form.nextServiceAt || null,
    gpsDeviceId: form.gpsDeviceId.trim() || undefined,
    gpsProvider: form.gpsProvider,
    notes: form.notes.trim() || undefined,
  }
}

export function TmsVehicleFormPage() {
  const { vehicleId } = useParams<{ vehicleId: string }>()
  const isEdit = Boolean(vehicleId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [vehicle, setVehicle] = useState<TmsVehicle | null>(null)
  const [modes, setModes] = useState<TmsMode[]>([])
  const [locations, setLocations] = useState<TmsLocation[]>([])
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
      const [modeList, locs] = await Promise.all([
        tmsModesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setModes(modeList)
      setLocations(locs)
      if (vehicleId) {
        const existing = await tmsVehiclesApi.get(vehicleId)
        setVehicle(existing)
        setForm(fromVehicle(existing))
      } else {
        setVehicle(null)
        const next = emptyForm()
        if (modeList[0]) next.modeId = modeList[0].id
        setForm(next)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load vehicle form'))
    } finally {
      setLoading(false)
    }
  }, [auth, vehicleId])

  useEffect(() => {
    void load()
  }, [load])

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.plateNumber.trim()) {
      toast.danger('Plate number is required')
      return
    }
    if (!form.modeId) {
      toast.danger('Transport mode is required')
      return
    }
    setSaving(true)
    try {
      const payload = toPayload(form)
      if (isEdit && vehicleId) {
        const updated = await tmsVehiclesApi.update(vehicleId, payload)
        toast.success(`${updated.code} updated`)
      } else {
        const created = await tmsVehiclesApi.create({ ...payload, organisationId: orgId })
        toast.success(`Vehicle ${created.code} created`)
      }
      void navigate(isEdit && vehicleId ? `/tms/vehicles/${vehicleId}` : '/tms/vehicles')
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

  const backTo = isEdit && vehicleId ? `/tms/vehicles/${vehicleId}` : '/tms/vehicles'

  return (
    <section className="space-y-4">
      <BackNav to={backTo} label={isEdit ? 'Back to vehicle' : 'Back to vehicles'} />
      <PageHeader
        title={isEdit ? `Edit ${vehicle?.code ?? 'vehicle'}` : 'Register vehicle'}
        subtitle="Capture registry, capacity, dimensions, fuel, mileage and compliance dates used by trip assignment."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Vehicle registry" description="Registration number, type and operational availability.">
          <FormGrid>
            {isEdit && vehicle ? (
              <Field label="Fleet code">
                <Input value={vehicle.code} disabled />
              </Field>
            ) : (
              <Field label="Fleet code">
                <Input value="Auto VEH-#####" disabled />
              </Field>
            )}
            <Field label="Registration number" required>
              <Input
                value={form.plateNumber}
                onChange={(e) => patch('plateNumber', e.target.value)}
                placeholder="12345-A-6"
              />
            </Field>
            <Field label="Display name">
              <Input
                value={form.name}
                onChange={(e) => patch('name', e.target.value)}
                placeholder="Optional — auto from type + plate"
              />
            </Field>
            <Field label="Transport mode" required>
              <Select
                value={form.modeId}
                onChange={(e) => patch('modeId', e.target.value)}
                options={modes.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` }))}
              />
            </Field>
            <Field label="Vehicle type">
              <Select
                value={form.vehicleType}
                onChange={(e) => patch('vehicleType', e.target.value as TmsVehicleType)}
                options={TYPE_OPTIONS}
              />
            </Field>
            <Field label="Vehicle status">
              <Select
                value={form.operationalStatus}
                onChange={(e) => patch('operationalStatus', e.target.value as TmsVehicleOpsStatus)}
                options={OPS_OPTIONS}
              />
            </Field>
            <Field label="Vehicle availability">
              <Select
                value={form.active ? 'true' : 'false'}
                onChange={(e) => patch('active', e.target.value === 'true')}
                options={[
                  { value: 'true', label: 'Active in registry' },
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
          </FormGrid>
        </FormSection>

        <FormSection title="Specifications" description="Make, model and identification.">
          <FormGrid>
            <Field label="Make">
              <Input value={form.make} onChange={(e) => patch('make', e.target.value)} placeholder="Mercedes-Benz" />
            </Field>
            <Field label="Model">
              <Input value={form.model} onChange={(e) => patch('model', e.target.value)} placeholder="Actros" />
            </Field>
            <Field label="Year">
              <Input
                value={form.modelYear}
                onChange={(e) => patch('modelYear', e.target.value)}
                inputMode="numeric"
                placeholder="2022"
              />
            </Field>
            <Field label="Color">
              <Input value={form.color} onChange={(e) => patch('color', e.target.value)} />
            </Field>
            <Field label="VIN">
              <Input value={form.vin} onChange={(e) => patch('vin', e.target.value)} placeholder="Chassis / VIN" />
            </Field>
            <Field label="GPS provider">
              <Select
                value={form.gpsProvider}
                onChange={(e) => patch('gpsProvider', e.target.value as TmsGpsProvider)}
                options={[
                  { value: 'NONE', label: 'None (no GPS)' },
                  { value: 'MOBILE', label: 'Driver phone (live app)' },
                  { value: 'GENERIC', label: 'Generic / webhook' },
                  { value: 'TRACCAR', label: 'Traccar' },
                  { value: 'FLEETCOMPLETE', label: 'Fleet Complete' },
                  { value: 'OTHER', label: 'Other' },
                ]}
              />
            </Field>
            <Field label="GPS device ID">
              <Input
                value={form.gpsDeviceId}
                onChange={(e) => patch('gpsDeviceId', e.target.value)}
                placeholder="Tracker reference (optional)"
                disabled={form.gpsProvider === 'NONE'}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Capacity & dimensions" description="Used for trip load checks, planning and dock fit.">
          <FormGrid>
            <Field label="Max weight (kg)">
              <Input
                value={form.maxWeightKg}
                onChange={(e) => patch('maxWeightKg', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Max volume (m³)">
              <Input
                value={form.maxVolumeM3}
                onChange={(e) => patch('maxVolumeM3', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Max pallets">
              <Input
                value={form.maxPallets}
                onChange={(e) => patch('maxPallets', e.target.value)}
                inputMode="numeric"
              />
            </Field>
            <Field label="Length (m)">
              <Input
                value={form.lengthM}
                onChange={(e) => patch('lengthM', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Width (m)">
              <Input
                value={form.widthM}
                onChange={(e) => patch('widthM', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Height (m)">
              <Input
                value={form.heightM}
                onChange={(e) => patch('heightM', e.target.value)}
                inputMode="decimal"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Fuel & mileage" description="Fuel type and current odometer for utilisation tracking.">
          <FormGrid>
            <Field label="Fuel type">
              <Select
                value={form.fuelType}
                onChange={(e) => patch('fuelType', e.target.value as TmsFuelType)}
                options={FUEL_OPTIONS}
              />
            </Field>
            <Field label="Fuel capacity (L)">
              <Input
                value={form.fuelCapacityL}
                onChange={(e) => patch('fuelCapacityL', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Mileage (km)">
              <Input
                value={form.odometerKm}
                onChange={(e) => patch('odometerKm', e.target.value)}
                inputMode="decimal"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection
          title="Compliance expirations"
          description="Expired insurance, registration or technical inspection blocks trip assignment. Documents are managed on the vehicle detail page."
        >
          <FormGrid>
            <Field label="Insurance expiration">
              <Input
                type="date"
                value={form.insuranceExpiry}
                onChange={(e) => patch('insuranceExpiry', e.target.value)}
              />
            </Field>
            <Field label="Registration expiration">
              <Input
                type="date"
                value={form.registrationExpiry}
                onChange={(e) => patch('registrationExpiry', e.target.value)}
              />
            </Field>
            <Field label="Technical inspection expiration">
              <Input
                type="date"
                value={form.technicalInspectionExpiry}
                onChange={(e) => patch('technicalInspectionExpiry', e.target.value)}
              />
            </Field>
            <Field label="Last service">
              <Input
                type="date"
                value={form.lastServiceAt}
                onChange={(e) => patch('lastServiceAt', e.target.value)}
              />
            </Field>
            <Field label="Next service">
              <Input
                type="date"
                value={form.nextServiceAt}
                onChange={(e) => patch('nextServiceAt', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Notes">
          <FormGridFull>
            <Field label="Internal notes">
              <Textarea
                value={form.notes}
                onChange={(e) => patch('notes', e.target.value)}
                rows={3}
                placeholder="Fleet notes…"
              />
            </Field>
          </FormGridFull>
        </FormSection>

        <FormActions>
          <Button type="button" variant="secondary" onClick={() => void navigate(backTo)}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Create vehicle'}
          </Button>
        </FormActions>
      </FormPage>
    </section>
  )
}
