import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Department } from '../../core/api/page.types'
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
import { departmentsApi, warehousesApi } from './warehouse.api'
import { DEPARTMENT_STATUS_FORM, FUNCTION_TYPE_OPTIONS } from './warehouse.options'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function DepartmentFormPage() {
  const { warehouseId, departmentId } = useParams()
  const isEdit = Boolean(departmentId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<Partial<Department>>({
    code: '',
    name: '',
    status: 'ACTIVE',
    functionType: 'ADMIN',
    notes: '',
  })
  const [parentWarehouseId, setParentWarehouseId] = useState(warehouseId ?? '')
  const [warehouseOptions, setWarehouseOptions] = useState<{ value: string; label: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (!isEdit) {
        const warehouses = await warehousesApi.list({ size: 100, status: 'ACTIVE' })
        setWarehouseOptions(
          warehouses.content.map((w) => ({
            value: w.id,
            label: `${w.code} — ${w.name}`,
          })),
        )
        if (warehouseId) setParentWarehouseId(warehouseId)
        else if (warehouses.content[0] && !parentWarehouseId) {
          setParentWarehouseId(warehouses.content[0].id)
        }
      }
      if (departmentId) {
        const d = await departmentsApi.get(departmentId)
        setForm(d)
        setParentWarehouseId(d.warehouseId)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load department form'))
    } finally {
      setLoading(false)
    }
  }, [auth, departmentId, isEdit, parentWarehouseId, warehouseId])

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount / id change
  }, [departmentId, warehouseId])

  function setField<K extends keyof Department>(key: K, value: Department[K] | string | number | null) {
    setForm((prev) => ({ ...prev, [key]: value as Department[K] }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!form.code?.trim() || !form.name?.trim()) {
      setFormError('Code and name are required')
      return
    }
    const targetWarehouseId = parentWarehouseId || warehouseId
    if (!isEdit && !targetWarehouseId) {
      setFormError('Select a warehouse')
      return
    }
    setSaving(true)
    try {
      const payload = {
        code: form.code!.trim(),
        name: form.name!.trim(),
        status: form.status || 'ACTIVE',
        functionType: form.functionType || 'ADMIN',
        floorZone: form.floorZone || undefined,
        costCenter: form.costCenter || undefined,
        managerTitle: form.managerTitle || undefined,
        headcountTarget: form.headcountTarget ?? undefined,
        notes: form.notes || '',
      }
      const saved = isEdit
        ? await departmentsApi.update(departmentId!, payload)
        : await departmentsApi.create(targetWarehouseId!, payload)
      toast.success(isEdit ? 'Department updated' : 'Department created')
      void navigate(`/departments/${saved.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  const backTo = isEdit
    ? `/departments/${departmentId}`
    : warehouseId
      ? `/warehouses/${warehouseId}`
      : '/departments'

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Department unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to={backTo} label="Back" />
      <PageHeader
        title={isEdit ? 'Edit department' : 'Create department'}
        subtitle="Operational unit inside a warehouse."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Basics">
          <FormGrid>
            {!isEdit ? (
              <FormGridFull>
                <Field label="Warehouse" htmlFor="dep-wh" required>
                  <Select
                    id="dep-wh"
                    value={parentWarehouseId}
                    onChange={(e) => setParentWarehouseId(e.target.value)}
                    options={warehouseOptions}
                  />
                </Field>
              </FormGridFull>
            ) : null}
            <Field label="Code" htmlFor="dep-code" required>
              <Input
                id="dep-code"
                value={form.code ?? ''}
                onChange={(e) => setField('code', e.target.value.toUpperCase())}
                required
              />
            </Field>
            <Field label="Status" htmlFor="dep-status">
              <Select
                id="dep-status"
                value={form.status ?? 'ACTIVE'}
                onChange={(e) => setField('status', e.target.value)}
                options={[...DEPARTMENT_STATUS_FORM]}
              />
            </Field>
            <FormGridFull>
              <Field label="Name" htmlFor="dep-name" required>
                <Input
                  id="dep-name"
                  value={form.name ?? ''}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </Field>
            </FormGridFull>
            <Field label="Function" htmlFor="dep-fn">
              <Select
                id="dep-fn"
                value={form.functionType ?? 'ADMIN'}
                onChange={(e) => setField('functionType', e.target.value)}
                options={[...FUNCTION_TYPE_OPTIONS]}
              />
            </Field>
            <Field label="Floor / zone" htmlFor="dep-zone">
              <Input
                id="dep-zone"
                value={form.floorZone ?? ''}
                onChange={(e) => setField('floorZone', e.target.value)}
              />
            </Field>
            <Field label="Cost center" htmlFor="dep-cc">
              <Input
                id="dep-cc"
                value={form.costCenter ?? ''}
                onChange={(e) => setField('costCenter', e.target.value)}
              />
            </Field>
            <Field label="Manager title" htmlFor="dep-mgr">
              <Input
                id="dep-mgr"
                value={form.managerTitle ?? ''}
                onChange={(e) => setField('managerTitle', e.target.value)}
              />
            </Field>
            <Field label="Headcount target" htmlFor="dep-hc">
              <Input
                id="dep-hc"
                type="number"
                value={form.headcountTarget ?? ''}
                onChange={(e) =>
                  setField(
                    'headcountTarget',
                    e.target.value === '' ? null : Number(e.target.value),
                  )
                }
              />
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="dep-notes">
                <Textarea
                  id="dep-notes"
                  rows={3}
                  value={form.notes ?? ''}
                  onChange={(e) => setField('notes', e.target.value)}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormSection
          title="Save"
          footer={
            <FormActions error={formError}>
              <Link to={backTo}>
                <Button variant="secondary" type="button">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={saving}>
                {isEdit ? 'Save changes' : 'Create department'}
              </Button>
            </FormActions>
          }
        >
          <p className="text-sm text-muted-foreground">
            {isEdit
              ? 'Warehouse assignment cannot be changed from this form.'
              : 'Choose the warehouse this department belongs to.'}
          </p>
        </FormSection>
      </FormPage>
    </div>
  )
}
