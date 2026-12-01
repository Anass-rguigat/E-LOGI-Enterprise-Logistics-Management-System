import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Department, JobPosition, Warehouse } from '../../core/api/page.types'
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
import { workShiftsApi } from './attendance.api'
import { warehousesApi, departmentsApi, positionsApi } from '../warehouse/warehouse.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

type FormState = {
  warehouseId: string
  departmentId: string
  positionId: string
  code: string
  name: string
  startTime: string
  endTime: string
  breakMinutes: string
  graceLateMinutes: string
  graceEarlyMinutes: string
  notes: string
}

const empty: FormState = {
  warehouseId: '',
  departmentId: '',
  positionId: '',
  code: '',
  name: '',
  startTime: '08:00',
  endTime: '17:00',
  breakMinutes: '60',
  graceLateMinutes: '10',
  graceEarlyMinutes: '10',
  notes: '',
}

function normalizeTime(value: string): string {
  if (!value) return value
  return value.length === 5 ? `${value}:00` : value
}

export function WorkShiftFormPage() {
  const { shiftId } = useParams()
  const isEdit = Boolean(shiftId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<FormState>(empty)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const wh = await warehousesApi.list({ size: 100 })
      setWarehouses(wh.content)

      if (shiftId) {
        const shift = await workShiftsApi.get(shiftId)
        let deps: Department[] = []
        let pos: JobPosition[] = []
        if (shift.warehouseId) {
          deps = (await departmentsApi.list(shift.warehouseId, { size: 100 })).content
        }
        if (shift.departmentId) {
          pos = (await positionsApi.list(shift.departmentId, { size: 100 })).content
        }
        setDepartments(deps)
        setPositions(pos)
        setForm({
          warehouseId: shift.warehouseId,
          departmentId: shift.departmentId || '',
          positionId: shift.positionId || '',
          code: shift.code,
          name: shift.name,
          startTime: shift.startTime?.slice(0, 5) ?? '',
          endTime: shift.endTime?.slice(0, 5) ?? '',
          breakMinutes: String(shift.breakMinutes),
          graceLateMinutes: String(shift.graceLateMinutes),
          graceEarlyMinutes: String(shift.graceEarlyMinutes),
          notes: shift.notes || '',
        })
      } else if (wh.content[0]) {
        const firstWh = wh.content[0].id
        const deps = (await departmentsApi.list(firstWh, { size: 100 })).content
        setDepartments(deps)
        setPositions([])
        setForm((prev) => ({ ...prev, warehouseId: firstWh }))
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load work shift'))
    } finally {
      setLoading(false)
    }
  }, [auth, shiftId])

  useEffect(() => {
    void load()
  }, [load])

  async function onWarehouseChange(id: string) {
    setForm((prev) => ({
      ...prev,
      warehouseId: id,
      departmentId: '',
      positionId: '',
    }))
    setPositions([])
    if (!id) {
      setDepartments([])
      return
    }
    try {
      const deps = await departmentsApi.list(id, { size: 100 })
      setDepartments(deps.content)
    } catch {
      setDepartments([])
    }
  }

  async function onDepartmentChange(id: string) {
    setForm((prev) => ({ ...prev, departmentId: id, positionId: '' }))
    if (!id) {
      setPositions([])
      return
    }
    try {
      const pos = await positionsApi.list(id, { size: 100 })
      setPositions(pos.content)
    } catch {
      setPositions([])
    }
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const warehouseOptions = useMemo(
    () => [
      { value: '', label: 'Select warehouse' },
      ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
    ],
    [warehouses],
  )
  const departmentOptions = useMemo(
    () => [
      { value: '', label: 'All departments' },
      ...departments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` })),
    ],
    [departments],
  )
  const positionOptions = useMemo(
    () => [
      { value: '', label: 'All positions' },
      ...positions.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
    ],
    [positions],
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!form.warehouseId) {
      setFormError('Warehouse is required')
      return
    }
    if (!form.name.trim()) {
      setFormError('Name is required')
      return
    }
    if (!form.startTime || !form.endTime) {
      setFormError('Start and end times are required')
      return
    }
    if (form.positionId && !form.departmentId) {
      setFormError('Department is required when a position is selected')
      return
    }
    setSaving(true)
    try {
      const payload = {
        warehouseId: form.warehouseId,
        departmentId: form.departmentId || null,
        positionId: form.positionId || null,
        name: form.name.trim(),
        startTime: normalizeTime(form.startTime),
        endTime: normalizeTime(form.endTime),
        breakMinutes: Number(form.breakMinutes) || 0,
        graceLateMinutes: Number(form.graceLateMinutes) || 0,
        graceEarlyMinutes: Number(form.graceEarlyMinutes) || 0,
        notes: form.notes,
      }
      if (isEdit && shiftId) {
        await workShiftsApi.update(shiftId, payload)
        toast.success('Work shift updated')
      } else {
        await workShiftsApi.create(payload)
        toast.success('Work shift created')
      }
      void navigate('/work-shifts')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Work shift unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/work-shifts" label="Work shifts" />
      <PageHeader
        title={isEdit ? 'Edit work shift' : 'Create work shift'}
        subtitle="Shifts belong to a warehouse, with optional department and position scope."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Organisation">
          <FormGrid>
            <Field label="Warehouse" htmlFor="ws-wh" required>
              <Select
                id="ws-wh"
                value={form.warehouseId}
                onChange={(e) => void onWarehouseChange(e.target.value)}
                options={warehouseOptions}
                required
              />
            </Field>
            <Field label="Department" htmlFor="ws-dep">
              <Select
                id="ws-dep"
                value={form.departmentId}
                onChange={(e) => void onDepartmentChange(e.target.value)}
                options={departmentOptions}
                disabled={!form.warehouseId}
              />
            </Field>
            <Field label="Position" htmlFor="ws-pos">
              <Select
                id="ws-pos"
                value={form.positionId}
                onChange={(e) => setField('positionId', e.target.value)}
                options={positionOptions}
                disabled={!form.departmentId}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Basics">
          <FormGrid>
            {isEdit ? (
              <Field label="Code" htmlFor="ws-code" hint="Assigned automatically">
                <Input id="ws-code" value={form.code} disabled readOnly />
              </Field>
            ) : (
              <FormGridFull>
                <p className="text-sm text-muted-foreground">
                  Code is generated automatically on save (e.g. WS-00001).
                </p>
              </FormGridFull>
            )}
            <FormGridFull>
              <Field label="Name" htmlFor="ws-name" required>
                <Input
                  id="ws-name"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </Field>
            </FormGridFull>
            <Field label="Start time" htmlFor="ws-start" required>
              <Input
                id="ws-start"
                type="time"
                value={form.startTime}
                onChange={(e) => setField('startTime', e.target.value)}
                required
              />
            </Field>
            <Field label="End time" htmlFor="ws-end" required>
              <Input
                id="ws-end"
                type="time"
                value={form.endTime}
                onChange={(e) => setField('endTime', e.target.value)}
                required
              />
            </Field>
            <Field label="Break (minutes)" htmlFor="ws-break">
              <Input
                id="ws-break"
                type="number"
                min={0}
                value={form.breakMinutes}
                onChange={(e) => setField('breakMinutes', e.target.value)}
              />
            </Field>
            <Field label="Grace late (minutes)" htmlFor="ws-grace-late">
              <Input
                id="ws-grace-late"
                type="number"
                min={0}
                value={form.graceLateMinutes}
                onChange={(e) => setField('graceLateMinutes', e.target.value)}
              />
            </Field>
            <Field label="Grace early (minutes)" htmlFor="ws-grace-early">
              <Input
                id="ws-grace-early"
                type="number"
                min={0}
                value={form.graceEarlyMinutes}
                onChange={(e) => setField('graceEarlyMinutes', e.target.value)}
              />
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="ws-notes">
                <Textarea
                  id="ws-notes"
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  rows={3}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <FormActions>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Create shift'}
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
