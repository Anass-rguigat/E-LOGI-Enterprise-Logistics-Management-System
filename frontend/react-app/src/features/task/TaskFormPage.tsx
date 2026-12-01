import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Warehouse } from '../../core/api/page.types'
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
import { warehousesApi } from '../warehouse/warehouse.api'
import {
  warehouseTasksApi,
  type WarehouseTaskPriority,
  type WarehouseTaskType,
} from './task.api'
import { autoTaskReference, autoTaskTitle } from '@/shared/lib/autoRef'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function TaskFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [warehouseId, setWarehouseId] = useState('')
  const [taskType, setTaskType] = useState<WarehouseTaskType>('GENERAL')
  const [priority, setPriority] = useState<WarehouseTaskPriority>('NORMAL')
  const [title, setTitle] = useState('')
  const [titleTouched, setTitleTouched] = useState(false)
  const [description, setDescription] = useState('')
  const [notes, setNotes] = useState('')
  const [dueAt, setDueAt] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const wh = await warehousesApi.list({ size: 100 })
      const active = wh.content.filter((w) => w.status === 'ACTIVE')
      setWarehouses(active)
      if (active[0]) setWarehouseId(active[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (titleTouched) return
    const wh = warehouses.find((w) => w.id === warehouseId)
    if (!wh) return
    setTitle(autoTaskTitle(taskType, wh.name))
  }, [taskType, warehouseId, warehouses, titleTouched])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!warehouseId || !title.trim()) {
      setFormError('Warehouse and title are required')
      return
    }
    setSaving(true)
    try {
      const created = await warehouseTasksApi.create({
        warehouseId,
        taskType,
        priority,
        title: title.trim(),
        description: description || undefined,
        notes: notes || undefined,
        dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
        reference: autoTaskReference(taskType),
      })
      toast.success('Task created')
      void navigate(`/warehouse-tasks/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Task form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <FormPage onSubmit={submit}>
      <BackNav to="/warehouse-tasks" label="Tasks" />
      <PageHeader
        title="New warehouse task"
        subtitle="Task number and reference are assigned automatically. Title defaults from type + warehouse."
      />
      <FormSection title="Task">
          <FormGrid>
            <Field label="Warehouse" htmlFor="tsk-wh" required>
              <Select
                id="tsk-wh"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.code} — ${w.name}`,
                }))}
                required
              />
            </Field>
            <Field label="Type" htmlFor="tsk-type" required>
              <Select
                id="tsk-type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as WarehouseTaskType)}
                options={[
                  'PUTAWAY',
                  'PICK',
                  'PACK',
                  'REPLENISH',
                  'RELOCATE',
                  'COUNT',
                  'TRANSFER_PREP',
                  'TRANSFER_IN',
                  'GENERAL',
                ].map((t) => ({ value: t, label: t }))}
              />
            </Field>
            <Field label="Priority" htmlFor="tsk-pri">
              <Select
                id="tsk-pri"
                value={priority}
                onChange={(e) => setPriority(e.target.value as WarehouseTaskPriority)}
                options={['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((t) => ({
                  value: t,
                  label: t,
                }))}
              />
            </Field>
            <Field label="Due at" htmlFor="tsk-due">
              <Input
                id="tsk-due"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </Field>
            <FormGridFull>
              <Field
                label="Title"
                htmlFor="tsk-title"
                required
                hint="Pre-filled — edit if you want a custom title"
              >
                <Input
                  id="tsk-title"
                  value={title}
                  onChange={(e) => {
                    setTitleTouched(true)
                    setTitle(e.target.value)
                  }}
                  required
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Description" htmlFor="tsk-desc">
                <Textarea
                  id="tsk-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Notes" htmlFor="tsk-notes">
                <Textarea
                  id="tsk-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>
        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
      <FormActions>
        <Button type="submit" loading={saving}>
          Create task
        </Button>
      </FormActions>
    </FormPage>
  )
}
