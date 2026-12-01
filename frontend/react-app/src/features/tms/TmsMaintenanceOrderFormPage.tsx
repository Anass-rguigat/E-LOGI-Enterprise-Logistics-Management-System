import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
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
  tmsMaintenanceApi,
  tmsVehiclesApi,
  type TmsDriver,
  type TmsMaintOrderType,
  type TmsMaintenanceSchedule,
  type TmsPriority,
  type TmsVehicle,
} from './tms.api'

type FormState = {
  vehicleId: string
  scheduleId: string
  requestedByDriverId: string
  orderType: TmsMaintOrderType
  priority: TmsPriority
  title: string
  description: string
  immobilizeVehicle: boolean
  laborCost: string
  otherCost: string
  currency: string
  odometerAtService: string
  vendorName: string
  notes: string
}

const empty = (): FormState => ({
  vehicleId: '',
  scheduleId: '',
  requestedByDriverId: '',
  orderType: 'REQUEST',
  priority: 'NORMAL',
  title: '',
  description: '',
  immobilizeVehicle: false,
  laborCost: '0',
  otherCost: '0',
  currency: 'MAD',
  odometerAtService: '',
  vendorName: '',
  notes: '',
})

export function TmsMaintenanceOrderFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [orgId, setOrgId] = useState('')
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [drivers, setDrivers] = useState<TmsDriver[]>([])
  const [schedules, setSchedules] = useState<TmsMaintenanceSchedule[]>([])
  const [form, setForm] = useState<FormState>(empty)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [v, d, s] = await Promise.all([
        tmsVehiclesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsDriversApi.list({ organisationId: org.id, activeOnly: true }),
        tmsMaintenanceApi.listSchedules({ organisationId: org.id, activeOnly: true }),
      ])
      setVehicles(v)
      setDrivers(d)
      setSchedules(s)
      const next = empty()
      if (v[0]) {
        next.vehicleId = v[0].id
        next.odometerAtService = String(v[0].odometerKm ?? 0)
      }
      setForm(next)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  function patch<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.vehicleId || !form.title.trim()) {
      toast.danger('Vehicle and title are required')
      return
    }
    setSaving(true)
    try {
      const created = await tmsMaintenanceApi.createOrder({
        organisationId: orgId,
        vehicleId: form.vehicleId,
        scheduleId: form.scheduleId || null,
        requestedByDriverId: form.requestedByDriverId || null,
        orderType: form.orderType,
        priority: form.priority,
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        immobilizeVehicle: form.immobilizeVehicle,
        laborCost: Number(form.laborCost) || 0,
        otherCost: Number(form.otherCost) || 0,
        currency: form.currency || 'MAD',
        odometerAtService: form.odometerAtService ? Number(form.odometerAtService) : null,
        vendorName: form.vendorName.trim() || undefined,
        notes: form.notes.trim() || undefined,
      })
      toast.success(`${created.number} created`)
      void navigate(`/tms/maintenance/orders/${created.id}`)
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

  const vehicleSchedules = schedules.filter((s) => s.vehicleId === form.vehicleId)

  return (
    <section className="space-y-4">
      <BackNav to="/tms/maintenance" label="Back to maintenance" />
      <PageHeader
        title="New maintenance order"
        subtitle="Create a request, repair order or preventive job. Immobilization sets the vehicle to Maintenance."
      />
      <FormPage onSubmit={submit}>
        <FormSection title="Order" description="Type, vehicle and priority.">
          <FormGrid>
            <Field label="Order type">
              <Select
                value={form.orderType}
                onChange={(e) => patch('orderType', e.target.value as TmsMaintOrderType)}
                options={[
                  { value: 'REQUEST', label: 'Maintenance request' },
                  { value: 'REPAIR', label: 'Repair order' },
                  { value: 'PREVENTIVE', label: 'Preventive work' },
                ]}
              />
            </Field>
            <Field label="Priority">
              <Select
                value={form.priority}
                onChange={(e) => patch('priority', e.target.value as TmsPriority)}
                options={[
                  { value: 'LOW', label: 'Low' },
                  { value: 'NORMAL', label: 'Normal' },
                  { value: 'HIGH', label: 'High' },
                  { value: 'URGENT', label: 'Urgent' },
                ]}
              />
            </Field>
            <Field label="Vehicle" required>
              <Select
                value={form.vehicleId}
                onChange={(e) => {
                  const id = e.target.value
                  const v = vehicles.find((x) => x.id === id)
                  setForm((prev) => ({
                    ...prev,
                    vehicleId: id,
                    scheduleId: '',
                    odometerAtService: v ? String(v.odometerKm ?? 0) : prev.odometerAtService,
                  }))
                }}
                options={[
                  { value: '', label: 'Select…' },
                  ...vehicles.map((v) => ({
                    value: v.id,
                    label: `${v.code} · ${v.plateNumber}`,
                  })),
                ]}
              />
            </Field>
            <Field label="Linked schedule">
              <Select
                value={form.scheduleId}
                onChange={(e) => patch('scheduleId', e.target.value)}
                options={[
                  { value: '', label: 'None' },
                  ...vehicleSchedules.map((s) => ({ value: s.id, label: s.title })),
                ]}
              />
            </Field>
            <Field label="Requested by driver">
              <Select
                value={form.requestedByDriverId}
                onChange={(e) => patch('requestedByDriverId', e.target.value)}
                options={[
                  { value: '', label: 'Optional' },
                  ...drivers.map((d) => ({
                    value: d.id,
                    label: `${d.code} · ${d.fullName}`,
                  })),
                ]}
              />
            </Field>
            <Field label="Immobilize vehicle">
              <Select
                value={form.immobilizeVehicle ? 'true' : 'false'}
                onChange={(e) => patch('immobilizeVehicle', e.target.value === 'true')}
                options={[
                  { value: 'false', label: 'No — keep available' },
                  { value: 'true', label: 'Yes — set Maintenance status' },
                ]}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Details & costs">
          <FormGrid>
            <Field label="Title" required>
              <Input value={form.title} onChange={(e) => patch('title', e.target.value)} />
            </Field>
            <Field label="Vendor">
              <Input value={form.vendorName} onChange={(e) => patch('vendorName', e.target.value)} />
            </Field>
            <Field label="Odometer at service">
              <Input
                value={form.odometerAtService}
                onChange={(e) => patch('odometerAtService', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Labor cost">
              <Input
                value={form.laborCost}
                onChange={(e) => patch('laborCost', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Other cost">
              <Input
                value={form.otherCost}
                onChange={(e) => patch('otherCost', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Currency">
              <Input value={form.currency} onChange={(e) => patch('currency', e.target.value)} />
            </Field>
          </FormGrid>
          <FormGridFull>
            <Field label="Description">
              <Textarea
                value={form.description}
                onChange={(e) => patch('description', e.target.value)}
                rows={3}
              />
            </Field>
            <Field label="Notes">
              <Textarea value={form.notes} onChange={(e) => patch('notes', e.target.value)} rows={2} />
            </Field>
          </FormGridFull>
        </FormSection>

        <FormActions>
          <Button type="button" variant="secondary" onClick={() => void navigate('/tms/maintenance')}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Create order
          </Button>
        </FormActions>
      </FormPage>
    </section>
  )
}
