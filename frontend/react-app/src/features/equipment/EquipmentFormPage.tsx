import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { organisationApi, warehousesApi } from '../warehouse/warehouse.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import {
  equipmentApi,
  type EquipmentCategory,
  type EquipmentStatus,
} from './equipment.api'

const CATEGORIES: EquipmentCategory[] = [
  'FORKLIFT',
  'PALLET_TRUCK',
  'ELECTRIC_PALLET_TRUCK',
  'HAND_TRUCK',
  'BARCODE_SCANNER',
  'HANDHELD_TERMINAL',
  'WAREHOUSE_PRINTER',
  'LOADING_EQUIPMENT',
  'SAFETY_EQUIPMENT',
  'OTHER',
]

export function EquipmentFormPage() {
  const { equipmentId } = useParams<{ equipmentId: string }>()
  const isEdit = Boolean(equipmentId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(isEdit)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [orgId, setOrgId] = useState('')
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [name, setName] = useState('')
  const [category, setCategory] = useState<EquipmentCategory>('FORKLIFT')
  const [status, setStatus] = useState<EquipmentStatus>('AVAILABLE')
  const [serialNumber, setSerialNumber] = useState('')
  const [manufacturer, setManufacturer] = useState('')
  const [model, setModel] = useState('')
  const [locationLabel, setLocationLabel] = useState('')
  const [nextInspectionAt, setNextInspectionAt] = useState('')
  const [plannedReplacementAt, setPlannedReplacementAt] = useState('')
  const [notes, setNotes] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const whs = await warehousesApi.list({ size: 200, status: 'ACTIVE' })
      setWarehouses(whs.content.map((w) => ({ id: w.id, name: w.name })))
      if (equipmentId) {
        const e = await equipmentApi.get(equipmentId)
        setWarehouseId(e.warehouseId)
        setName(e.name)
        setCategory(e.category)
        setStatus(e.status)
        setSerialNumber(e.serialNumber)
        setManufacturer(e.manufacturer)
        setModel(e.model)
        setLocationLabel(e.locationLabel)
        setNextInspectionAt(e.nextInspectionAt?.slice(0, 10) ?? '')
        setPlannedReplacementAt(e.plannedReplacementAt?.slice(0, 10) ?? '')
        setNotes(e.notes)
      } else if (whs.content[0]) {
        setWarehouseId(whs.content[0].id)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth, equipmentId])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!warehouseId || !name.trim()) {
      toast.danger('Warehouse and name are required')
      return
    }
    setSaving(true)
    try {
      if (isEdit && equipmentId) {
        await equipmentApi.update(equipmentId, {
          warehouseId,
          name: name.trim(),
          category,
          status,
          serialNumber,
          manufacturer,
          model,
          locationLabel,
          nextInspectionAt: nextInspectionAt || undefined,
          plannedReplacementAt: plannedReplacementAt || undefined,
          notes,
        })
        toast.success('Equipment updated')
        void navigate(`/equipment/${equipmentId}`)
      } else {
        const created = await equipmentApi.create({
          organisationId: orgId,
          warehouseId,
          name: name.trim(),
          category,
          status,
          serialNumber,
          manufacturer,
          model,
          locationLabel,
          nextInspectionAt: nextInspectionAt || undefined,
          plannedReplacementAt: plannedReplacementAt || undefined,
          notes,
          active: true,
        })
        toast.success('Equipment registered')
        void navigate(`/equipment/${created.id}`)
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
      <ErrorState title="Form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/equipment" label="Equipment" />
      <SectionCard title={isEdit ? 'Edit equipment' : 'Register equipment'}>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Warehouse" required>
            <Select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              placeholder="Select warehouse"
              options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
            />
          </Field>
          <Field label="Name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as EquipmentCategory)}
                options={CATEGORIES.map((c) => ({
                  value: c,
                  label: c.replaceAll('_', ' '),
                }))}
              />
            </Field>
            <Field label="Status">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as EquipmentStatus)}
                options={['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'].map(
                  (s) => ({ value: s, label: s.replaceAll('_', ' ') }),
                )}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Serial number">
              <Input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} />
            </Field>
            <Field label="Location label">
              <Input value={locationLabel} onChange={(e) => setLocationLabel(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Manufacturer">
              <Input value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} />
            </Field>
            <Field label="Model">
              <Input value={model} onChange={(e) => setModel(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Next inspection">
              <Input type="date" value={nextInspectionAt} onChange={(e) => setNextInspectionAt(e.target.value)} />
            </Field>
            <Field label="Planned replacement">
              <Input
                type="date"
                value={plannedReplacementAt}
                onChange={(e) => setPlannedReplacementAt(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Notes">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : isEdit ? 'Save' : 'Create'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void navigate(-1)}>
              Cancel
            </Button>
          </div>
        </form>
      </SectionCard>
    </div>
  )
}