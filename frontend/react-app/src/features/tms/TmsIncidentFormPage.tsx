import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee } from '../../core/api/page.types'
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
import { BackNav } from '@/shared/components/BackNav'
import { FormGridFull } from '@/shared/components/FormGrid'
import { FormActions, FormGrid, FormPage, FormSection } from '@/shared/components/FormSection'
import {
  tmsIncidentsApi,
  tmsShipmentsApi,
  tmsTripsApi,
  type TmsIncidentCategory,
  type TmsIncidentSeverity,
  type TmsShipment,
  type TmsTrip,
} from './tms.api'
import { INCIDENT_CATEGORY_LABEL, INCIDENT_SEVERITY_LABEL } from './tms.helpers'

type FormState = {
  title: string
  description: string
  locationNote: string
  category: TmsIncidentCategory
  severity: TmsIncidentSeverity
  tripId: string
  shipmentId: string
  assigneeEmployeeId: string
}

const emptyForm = (): FormState => ({
  title: '',
  description: '',
  locationNote: '',
  category: 'OTHER',
  severity: 'MEDIUM',
  tripId: '',
  shipmentId: '',
  assigneeEmployeeId: '',
})

export function TmsIncidentFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const presetTripId = searchParams.get('tripId') || ''
  const presetShipmentId = searchParams.get('shipmentId') || ''

  const [form, setForm] = useState<FormState>(() => ({
    ...emptyForm(),
    tripId: presetTripId,
    shipmentId: presetShipmentId,
  }))
  const [trips, setTrips] = useState<TmsTrip[]>([])
  const [shipments, setShipments] = useState<TmsShipment[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [orgId, setOrgId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [tripList, shipmentList, emps] = await Promise.all([
        tmsTripsApi.list({ organisationId: org.id }),
        tmsShipmentsApi.list({ organisationId: org.id }),
        employeesApi.list({ size: 200, status: 'ACTIVE' }),
      ])
      setTrips(tripList)
      setShipments(shipmentList)
      setEmployees(emps.content)

      if (presetTripId && !presetShipmentId) {
        const trip = tripList.find((t) => t.id === presetTripId)
        if (trip?.shipmentIds?.length === 1) {
          setForm((f) => ({ ...f, shipmentId: trip.shipmentIds[0] }))
        }
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form data'))
    } finally {
      setLoading(false)
    }
  }, [auth, presetTripId, presetShipmentId])

  useEffect(() => {
    void load()
  }, [load])

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!orgId || !form.title.trim()) return
    setSaving(true)
    try {
      const created = await tmsIncidentsApi.create({
        organisationId: orgId,
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        locationNote: form.locationNote.trim() || undefined,
        category: form.category,
        severity: form.severity,
        tripId: form.tripId || undefined,
        shipmentId: form.shipmentId || undefined,
        assigneeEmployeeId: form.assigneeEmployeeId || undefined,
      })
      toast.success('Incident reported')
      void navigate(`/tms/incidents/${created.id}`)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to report incident'))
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

  const tripShipments = form.tripId
    ? shipments.filter((s) => {
        const trip = trips.find((t) => t.id === form.tripId)
        return trip?.shipmentIds?.includes(s.id)
      })
    : shipments

  return (
    <FormPage onSubmit={onSubmit}>
      <BackNav to="/tms/incidents" label="Incidents" />
      <PageHeader
        title="Report incident"
        subtitle="Capture an operational exception and link it to the trip or shipment"
      />

      <FormSection title="What happened" description="Title, category and severity">
        <FormGrid>
          <FormGridFull>
            <Field label="Title" required>
              <Input
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                placeholder="e.g. Delay at border checkpoint"
                required
              />
            </Field>
          </FormGridFull>
          <Field label="Category" required>
            <Select
              value={form.category}
              onChange={(e) => setField('category', e.target.value as TmsIncidentCategory)}
              options={Object.entries(INCIDENT_CATEGORY_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Field>
          <Field label="Severity" required>
            <Select
              value={form.severity}
              onChange={(e) => setField('severity', e.target.value as TmsIncidentSeverity)}
              options={Object.entries(INCIDENT_SEVERITY_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </Field>
          <FormGridFull>
            <Field label="Location note">
              <Input
                value={form.locationNote}
                onChange={(e) => setField('locationNote', e.target.value)}
                placeholder="Highway exit, depot, border, city…"
              />
            </Field>
          </FormGridFull>
          <FormGridFull>
            <Field label="Description">
              <Textarea
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                rows={4}
                placeholder="Operational details, impact, and immediate actions taken"
              />
            </Field>
          </FormGridFull>
        </FormGrid>
      </FormSection>

      <FormSection
        title="Linked operations"
        description="Relate this incident to a trip and/or shipment for full context"
      >
        <FormGrid>
          <Field label="Trip">
            <Select
              value={form.tripId}
              onChange={(e) => {
                const tripId = e.target.value
                setForm((f) => ({
                  ...f,
                  tripId,
                  shipmentId:
                    tripId && f.shipmentId
                      ? trips.find((t) => t.id === tripId)?.shipmentIds?.includes(f.shipmentId)
                        ? f.shipmentId
                        : ''
                      : f.shipmentId,
                }))
              }}
              options={[
                { value: '', label: 'No trip link' },
                ...trips.map((t) => ({
                  value: t.id,
                  label: `${t.number} — ${t.title || t.status}`,
                })),
              ]}
            />
          </Field>
          <Field label="Shipment">
            <Select
              value={form.shipmentId}
              onChange={(e) => setField('shipmentId', e.target.value)}
              options={[
                { value: '', label: 'No shipment link' },
                ...tripShipments.map((s) => ({
                  value: s.id,
                  label: `${s.number} — ${s.title || s.status}`,
                })),
              ]}
            />
          </Field>
          <FormGridFull>
            <Field label="Assign to">
              <Select
                value={form.assigneeEmployeeId}
                onChange={(e) => setField('assigneeEmployeeId', e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...employees.map((e) => ({
                    value: e.id,
                    label: `${e.firstName} ${e.lastName}`,
                  })),
                ]}
              />
            </Field>
          </FormGridFull>
        </FormGrid>
      </FormSection>

      <FormActions>
        <Button type="button" variant="secondary" disabled={saving} onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || !form.title.trim()}>
          {saving ? 'Reporting…' : 'Report incident'}
        </Button>
      </FormActions>
    </FormPage>
  )
}
