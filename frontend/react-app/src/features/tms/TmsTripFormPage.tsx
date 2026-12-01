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
import { FormActions, FormGrid, FormPage, FormSection } from '@/shared/components/FormSection'
import {
  tmsLocationsApi,
  tmsModesApi,
  tmsTripsApi,
  type TmsLocation,
  type TmsMode,
  type TmsPriority,
  type TmsServiceType,
  type TmsTrip,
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
  notes: string
  priority: TmsPriority
  serviceType: TmsServiceType
  externalReference: string
  modeId: string
  originLocationId: string
  destLocationId: string
  midStopIds: string[]
  scheduledDeparture: string
  scheduledArrival: string
  plannedLoadingAt: string
  plannedUnloadAt: string
  odometerStartKm: string
  odometerEndKm: string
  actualDistanceKm: string
}

const emptyForm = (): FormState => ({
  title: '',
  notes: '',
  priority: 'NORMAL',
  serviceType: 'STANDARD',
  externalReference: '',
  modeId: '',
  originLocationId: '',
  destLocationId: '',
  midStopIds: [],
  scheduledDeparture: '',
  scheduledArrival: '',
  plannedLoadingAt: '',
  plannedUnloadAt: '',
  odometerStartKm: '',
  odometerEndKm: '',
  actualDistanceKm: '',
})

function fromTrip(t: TmsTrip): FormState {
  const midStopIds = t.stops
    .filter((s) => s.stopType === 'STOP')
    .sort((a, b) => a.seqNo - b.seqNo)
    .map((s) => s.locationId)
  return {
    title: t.title || '',
    notes: t.notes || '',
    priority: t.priority ?? 'NORMAL',
    serviceType: t.serviceType ?? 'STANDARD',
    externalReference: t.externalReference || '',
    modeId: t.modeId || '',
    originLocationId: t.originLocationId || '',
    destLocationId: t.destLocationId || '',
    midStopIds,
    scheduledDeparture: toDatetimeLocalValue(t.scheduledDeparture),
    scheduledArrival: toDatetimeLocalValue(t.scheduledArrival),
    plannedLoadingAt: toDatetimeLocalValue(t.plannedLoadingAt),
    plannedUnloadAt: toDatetimeLocalValue(t.plannedUnloadAt),
    odometerStartKm: t.odometerStartKm != null ? String(t.odometerStartKm) : '',
    odometerEndKm: t.odometerEndKm != null ? String(t.odometerEndKm) : '',
    actualDistanceKm: t.actualDistanceKm != null ? String(t.actualDistanceKm) : '',
  }
}

function parseOptionalNumber(value: string): number | undefined {
  const t = value.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

export function TmsTripFormPage() {
  const { tripId } = useParams()
  const isEdit = Boolean(tripId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [orgId, setOrgId] = useState('')
  const [modes, setModes] = useState<TmsMode[]>([])
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [tripNumber, setTripNumber] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [m, locs] = await Promise.all([
        tmsModesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setModes(m)
      setLocations(locs)
      if (tripId) {
        const trip = await tmsTripsApi.get(tripId)
        if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED') {
          toast.danger('Terminal trips cannot be edited')
          void navigate(`/tms/trips/${trip.id}`)
          return
        }
        setTripNumber(trip.number)
        setForm(fromTrip(trip))
      } else {
        setTripNumber(null)
        const base = emptyForm()
        if (m[0]) base.modeId = m[0].id
        setForm(base)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load'))
    } finally {
      setLoading(false)
    }
  }, [auth, navigate, toast, tripId])

  useEffect(() => {
    void load()
  }, [load])

  const locationOptions = locations.map((l) => ({ value: l.id, label: `${l.code} — ${l.name}` }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!orgId || !form.modeId || !form.originLocationId || !form.destLocationId) {
      toast.danger('Mode, origin and destination are required')
      return
    }
    if (form.originLocationId === form.destLocationId) {
      toast.danger('Origin and destination must differ')
      return
    }
    setSaving(true)
    try {
      const stops = form.midStopIds
        .filter(Boolean)
        .map((locationId) => ({ locationId, stopType: 'STOP' as const }))
      if (isEdit && tripId) {
        await tmsTripsApi.update(tripId, {
          title: form.title.trim() || undefined,
          notes: form.notes.trim(),
          priority: form.priority,
          serviceType: form.serviceType,
          modeId: form.modeId,
          originLocationId: form.originLocationId,
          destLocationId: form.destLocationId,
          plannedLoadingAt: datetimeLocalToIso(form.plannedLoadingAt),
          plannedUnloadAt: datetimeLocalToIso(form.plannedUnloadAt),
          odometerStartKm: parseOptionalNumber(form.odometerStartKm) ?? null,
          odometerEndKm: parseOptionalNumber(form.odometerEndKm) ?? null,
          actualDistanceKm: parseOptionalNumber(form.actualDistanceKm) ?? null,
          stops,
        })
        if (form.scheduledDeparture || form.scheduledArrival) {
          await tmsTripsApi.schedule(
            tripId,
            datetimeLocalToIso(form.scheduledDeparture),
            datetimeLocalToIso(form.scheduledArrival),
          )
        }
        toast.success('Trip updated')
        void navigate(`/tms/trips/${tripId}`)
      } else {
        const trip = await tmsTripsApi.create({
          organisationId: orgId,
          title: form.title.trim() || undefined,
          notes: form.notes.trim() || undefined,
          priority: form.priority,
          serviceType: form.serviceType,
          modeId: form.modeId,
          originLocationId: form.originLocationId,
          destLocationId: form.destLocationId,
          scheduledDeparture: datetimeLocalToIso(form.scheduledDeparture),
          scheduledArrival: datetimeLocalToIso(form.scheduledArrival),
          plannedLoadingAt: datetimeLocalToIso(form.plannedLoadingAt),
          plannedUnloadAt: datetimeLocalToIso(form.plannedUnloadAt),
          stops: stops.length ? stops : undefined,
        })
        toast.success(`Trip ${trip.number} created`)
        void navigate(`/tms/trips/${trip.id}`)
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, isEdit ? 'Update failed' : 'Create failed'))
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
    <FormPage onSubmit={submit}>
      <BackNav to={isEdit && tripId ? `/tms/trips/${tripId}` : '/tms/trips'} label="Trips" />
      <PageHeader
        title={isEdit ? 'Edit trip' : 'New trip'}
        subtitle={
          isEdit && tripNumber
            ? `${tripNumber} · reference auto-managed`
            : 'Number and reference auto-generated (TRP-##### / REF-TRP-#####). Title defaults from the route.'
        }
      />

      <FormSection title="Identity" description="Priority and service level. Number and reference are generated automatically.">
        <FormGrid>
          {isEdit && tripNumber ? (
            <Field label="Number">
              <Input value={tripNumber} disabled />
            </Field>
          ) : (
            <Field label="Number">
              <Input value="Auto TRP-#####" disabled />
            </Field>
          )}
          {isEdit && form.externalReference ? (
            <Field label="External reference">
              <Input value={form.externalReference} disabled />
            </Field>
          ) : (
            <Field label="External reference">
              <Input value="Auto REF-TRP-#####" disabled />
            </Field>
          )}
          <Field label="Title" hint="Leave blank to use origin → destination codes">
            <Input
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="Auto from route"
            />
          </Field>
          <Field label="Priority" required>
            <Select
              value={form.priority}
              onChange={(e) => set('priority', e.target.value as TmsPriority)}
              options={PRIORITY_OPTIONS}
            />
          </Field>
          <Field label="Service" required>
            <Select
              value={form.serviceType}
              onChange={(e) => set('serviceType', e.target.value as TmsServiceType)}
              options={SERVICE_OPTIONS}
            />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection
        title="Route"
        description="Mode, endpoints and ordered intermediate stops. Distance uses road routing when available."
      >
        <FormGrid>
          <Field label="Mode" required>
            <Select
              value={form.modeId}
              onChange={(e) => set('modeId', e.target.value)}
              options={modes.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` }))}
            />
          </Field>
          <div />
          <Field label="Origin" required>
            <Select
              value={form.originLocationId}
              onChange={(e) => set('originLocationId', e.target.value)}
              options={[{ value: '', label: 'Select…' }, ...locationOptions]}
            />
          </Field>
          <Field label="Destination" required>
            <Select
              value={form.destLocationId}
              onChange={(e) => set('destLocationId', e.target.value)}
              options={[{ value: '', label: 'Select…' }, ...locationOptions]}
            />
          </Field>
        </FormGrid>

        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Intermediate stops</p>
            <Button
              type="button"
              variant="secondary"
              className="h-8 px-2.5 text-xs"
              onClick={() => set('midStopIds', [...form.midStopIds, ''])}
            >
              Add stop
            </Button>
          </div>
          {form.midStopIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">No intermediate stops — direct origin to destination.</p>
          ) : (
            <ul className="space-y-2">
              {form.midStopIds.map((stopId, index) => (
                <li key={`stop-${index}`} className="flex flex-wrap items-end gap-2">
                  <Field label={`Stop ${index + 1}`} className="min-w-[16rem] flex-1">
                    <Select
                      value={stopId}
                      onChange={(e) => {
                        const next = [...form.midStopIds]
                        next[index] = e.target.value
                        set('midStopIds', next)
                      }}
                      options={[{ value: '', label: 'Select location…' }, ...locationOptions]}
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 px-2 text-xs"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...form.midStopIds]
                      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
                      set('midStopIds', next)
                    }}
                  >
                    Up
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 px-2 text-xs"
                    disabled={index === form.midStopIds.length - 1}
                    onClick={() => {
                      const next = [...form.midStopIds]
                      ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
                      set('midStopIds', next)
                    }}
                  >
                    Down
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 px-2 text-xs"
                    onClick={() =>
                      set(
                        'midStopIds',
                        form.midStopIds.filter((_, i) => i !== index),
                      )
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </FormSection>

      <FormSection
        title="Schedule"
        description="Distance, ETA, cost and CO₂ are computed from the route and mode."
      >
        <FormGrid>
          <Field label="Scheduled departure">
            <Input
              type="datetime-local"
              value={form.scheduledDeparture}
              onChange={(e) => set('scheduledDeparture', e.target.value)}
            />
          </Field>
          <Field label="Scheduled arrival" hint="Auto-filled from ETA if left empty">
            <Input
              type="datetime-local"
              value={form.scheduledArrival}
              onChange={(e) => set('scheduledArrival', e.target.value)}
            />
          </Field>
          <Field label="Planned loading">
            <Input
              type="datetime-local"
              value={form.plannedLoadingAt}
              onChange={(e) => set('plannedLoadingAt', e.target.value)}
            />
          </Field>
          <Field label="Planned unload">
            <Input
              type="datetime-local"
              value={form.plannedUnloadAt}
              onChange={(e) => set('plannedUnloadAt', e.target.value)}
            />
          </Field>
        </FormGrid>
      </FormSection>

      {isEdit ? (
        <FormSection title="Execution" description="Odometer readings for actual distance tracking.">
          <FormGrid>
            <Field label="Odometer start (km)">
              <Input
                type="number"
                min={0}
                step="0.1"
                value={form.odometerStartKm}
                onChange={(e) => set('odometerStartKm', e.target.value)}
              />
            </Field>
            <Field label="Odometer end (km)">
              <Input
                type="number"
                min={0}
                step="0.1"
                value={form.odometerEndKm}
                onChange={(e) => set('odometerEndKm', e.target.value)}
              />
            </Field>
            <Field label="Actual distance (km)" hint="Derived from odometer when both set">
              <Input
                type="number"
                min={0}
                step="0.1"
                value={form.actualDistanceKm}
                onChange={(e) => set('actualDistanceKm', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>
      ) : null}

      <FormActions>
        <Button type="button" variant="secondary" disabled={saving} onClick={() => void navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {isEdit ? 'Save changes' : 'Create trip'}
        </Button>
      </FormActions>
    </FormPage>
  )
}
