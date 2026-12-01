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
import { warehouseMovementsApi, type WarehouseMovementType } from './movement.api'
import { autoMovementReference } from '@/shared/lib/autoRef'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function MovementFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [movementType, setMovementType] = useState<WarehouseMovementType>('RELOCATE')
  const [fromWarehouseId, setFromWarehouseId] = useState('')
  const [toWarehouseId, setToWarehouseId] = useState('')
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const wh = await warehousesApi.list({ size: 100 })
      const active = wh.content.filter((w) => w.status === 'ACTIVE')
      setWarehouses(active)
      if (active[0]) {
        setFromWarehouseId(active[0].id)
        setToWarehouseId(active[0].id)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!fromWarehouseId || !reason.trim()) {
      setFormError('Warehouse and reason are required')
      return
    }
    if (movementType === 'TRANSFER' && (!toWarehouseId || toWarehouseId === fromWarehouseId)) {
      setFormError('Transfer requires a different destination warehouse')
      return
    }
    setSaving(true)
    try {
      const created = await warehouseMovementsApi.create({
        movementType,
        fromWarehouseId,
        toWarehouseId: movementType === 'TRANSFER' ? toWarehouseId : undefined,
        reason: reason.trim(),
        reference: autoMovementReference(movementType),
        notes: notes || undefined,
      })
      toast.success('Movement created')
      void navigate(`/warehouse-movements/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Movement form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const whOptions = [
    { value: '', label: 'Select warehouse' },
    ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
  ]

  return (
    <div className="grid gap-6">
      <BackNav to="/warehouse-movements" label="Movements" />
      <PageHeader title="New warehouse movement" subtitle="Document-driven stock move with approval." />
      <FormPage onSubmit={submit}>
        <FormSection title="Header">
          <FormGrid>
            <Field label="Type" htmlFor="mov-type" required>
              <Select
                id="mov-type"
                value={movementType}
                onChange={(e) => setMovementType(e.target.value as WarehouseMovementType)}
                options={[
                  { value: 'RELOCATE', label: 'Relocate' },
                  { value: 'PUTAWAY', label: 'Putaway' },
                  { value: 'REPLENISH', label: 'Replenish' },
                  { value: 'PICK', label: 'Pick' },
                  { value: 'PACK', label: 'Pack' },
                  { value: 'TRANSFER', label: 'Inter-warehouse transfer' },
                ]}
              />
            </Field>
            <Field label="From warehouse" htmlFor="mov-from" required>
              <Select
                id="mov-from"
                value={fromWarehouseId}
                onChange={(e) => setFromWarehouseId(e.target.value)}
                options={whOptions}
                required
              />
            </Field>
            {movementType === 'TRANSFER' ? (
              <Field label="To warehouse" htmlFor="mov-to" required>
                <Select
                  id="mov-to"
                  value={toWarehouseId}
                  onChange={(e) => setToWarehouseId(e.target.value)}
                  options={whOptions}
                  required
                />
              </Field>
            ) : null}
            <Field
              label="Reason"
              htmlFor="mov-reason"
              required
              hint="Document number and reference are assigned automatically"
            >
              <Input
                id="mov-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="mov-notes">
                <Textarea id="mov-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>
        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
        <FormActions>
          <Button type="submit" loading={saving}>
            Create
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
