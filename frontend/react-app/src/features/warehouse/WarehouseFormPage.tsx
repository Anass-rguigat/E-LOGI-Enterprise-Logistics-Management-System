import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Employee, Warehouse } from '../../core/api/page.types'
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
import { warehousesApi } from './warehouse.api'
import { employeesApi } from '../hr/employees.api'
import { WAREHOUSE_STATUS_FORM } from './warehouse.options'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

const empty: Partial<Warehouse> = {
  code: '',
  name: '',
  status: 'ACTIVE',
  timezone: 'UTC',
  notes: '',
  managerEmployeeId: null,
}

export function WarehouseFormPage() {
  const { warehouseId } = useParams()
  const isEdit = Boolean(warehouseId)
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<Partial<Warehouse>>(empty)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(isEdit)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    if (!warehouseId) return
    setLoading(true)
    setError(null)
    try {
      const [wh, empPage] = await Promise.all([
        warehousesApi.get(warehouseId),
        perms.has('EMPLOYEE_READ')
          ? employeesApi.list({ warehouseId, status: 'ACTIVE', size: 200 }).catch(() => null)
          : Promise.resolve(null),
      ])
      setForm(wh)
      setEmployees(empPage?.content ?? [])
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load warehouse'))
    } finally {
      setLoading(false)
    }
  }, [auth, perms, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  function setField<K extends keyof Warehouse>(key: K, value: Warehouse[K] | string | number | null) {
    setForm((prev) => ({ ...prev, [key]: value as Warehouse[K] }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!form.code?.trim() || !form.name?.trim()) {
      setFormError('Code and name are required')
      return
    }
    setSaving(true)
    try {
      const payload = {
        code: form.code!.trim(),
        name: form.name!.trim(),
        status: form.status || 'ACTIVE',
        addressLine1: form.addressLine1 || undefined,
        addressLine2: form.addressLine2 || undefined,
        city: form.city || undefined,
        region: form.region || undefined,
        postalCode: form.postalCode || undefined,
        countryCode: form.countryCode || undefined,
        latitude: form.latitude ?? undefined,
        longitude: form.longitude ?? undefined,
        timezone: form.timezone || 'UTC',
        totalAreaSqm: form.totalAreaSqm ?? undefined,
        storageCapacityM3: form.storageCapacityM3 ?? undefined,
        dockDoorCount: form.dockDoorCount ?? undefined,
        operatingHours: form.operatingHours || undefined,
        contactName: form.contactName || undefined,
        contactEmail: form.contactEmail || undefined,
        contactPhone: form.contactPhone || undefined,
        managerEmployeeId: form.managerEmployeeId || null,
        notes: form.notes || '',
      }
      const saved = isEdit
        ? await warehousesApi.update(warehouseId!, payload)
        : await warehousesApi.create(payload)
      toast.success(isEdit ? 'Warehouse updated' : 'Warehouse created')
      void navigate(`/warehouses/${saved.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Warehouse unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to={isEdit ? `/warehouses/${warehouseId}` : '/warehouses'} label="Back" />
      <PageHeader
        title={isEdit ? 'Edit warehouse' : 'Create warehouse'}
        subtitle="Identity, location, and operational capacity."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Basics">
          <FormGrid>
            <Field label="Code" htmlFor="wh-code" required>
              <Input
                id="wh-code"
                value={form.code ?? ''}
                onChange={(e) => setField('code', e.target.value.toUpperCase())}
                required
              />
            </Field>
            <Field label="Status" htmlFor="wh-status">
              <Select
                id="wh-status"
                value={form.status ?? 'ACTIVE'}
                onChange={(e) => setField('status', e.target.value)}
                options={[...WAREHOUSE_STATUS_FORM]}
              />
            </Field>
            <FormGridFull>
              <Field label="Name" htmlFor="wh-name" required>
                <Input
                  id="wh-name"
                  value={form.name ?? ''}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormSection title="Location" description="Physical site address and coordinates.">
          <FormGrid>
            <FormGridFull>
              <Field label="Address line 1" htmlFor="wh-a1">
                <Input
                  id="wh-a1"
                  value={form.addressLine1 ?? ''}
                  onChange={(e) => setField('addressLine1', e.target.value)}
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Address line 2" htmlFor="wh-a2">
                <Input
                  id="wh-a2"
                  value={form.addressLine2 ?? ''}
                  onChange={(e) => setField('addressLine2', e.target.value)}
                />
              </Field>
            </FormGridFull>
            <Field label="City" htmlFor="wh-city">
              <Input
                id="wh-city"
                value={form.city ?? ''}
                onChange={(e) => setField('city', e.target.value)}
              />
            </Field>
            <Field label="Region" htmlFor="wh-region">
              <Input
                id="wh-region"
                value={form.region ?? ''}
                onChange={(e) => setField('region', e.target.value)}
              />
            </Field>
            <Field label="Postal code" htmlFor="wh-postal">
              <Input
                id="wh-postal"
                value={form.postalCode ?? ''}
                onChange={(e) => setField('postalCode', e.target.value)}
              />
            </Field>
            <Field label="Country code" htmlFor="wh-cc">
              <Input
                id="wh-cc"
                value={form.countryCode ?? ''}
                onChange={(e) => setField('countryCode', e.target.value.toUpperCase())}
                maxLength={2}
              />
            </Field>
            <Field label="Latitude" htmlFor="wh-lat">
              <Input
                id="wh-lat"
                type="number"
                step="any"
                value={form.latitude ?? ''}
                onChange={(e) =>
                  setField('latitude', e.target.value === '' ? null : Number(e.target.value))
                }
              />
            </Field>
            <Field label="Longitude" htmlFor="wh-lng">
              <Input
                id="wh-lng"
                type="number"
                step="any"
                value={form.longitude ?? ''}
                onChange={(e) =>
                  setField('longitude', e.target.value === '' ? null : Number(e.target.value))
                }
              />
            </Field>
            <Field label="Timezone" htmlFor="wh-tz">
              <Input
                id="wh-tz"
                value={form.timezone ?? ''}
                onChange={(e) => setField('timezone', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Operations">
          <FormGrid>
            <Field label="Total area (m²)" htmlFor="wh-area">
              <Input
                id="wh-area"
                type="number"
                step="any"
                value={form.totalAreaSqm ?? ''}
                onChange={(e) =>
                  setField('totalAreaSqm', e.target.value === '' ? null : Number(e.target.value))
                }
              />
            </Field>
            <Field label="Storage capacity (m³)" htmlFor="wh-cap">
              <Input
                id="wh-cap"
                type="number"
                step="any"
                value={form.storageCapacityM3 ?? ''}
                onChange={(e) =>
                  setField(
                    'storageCapacityM3',
                    e.target.value === '' ? null : Number(e.target.value),
                  )
                }
              />
            </Field>
            <Field label="Dock doors" htmlFor="wh-docks">
              <Input
                id="wh-docks"
                type="number"
                value={form.dockDoorCount ?? ''}
                onChange={(e) =>
                  setField(
                    'dockDoorCount',
                    e.target.value === '' ? null : Number(e.target.value),
                  )
                }
              />
            </Field>
            <Field label="Operating hours" htmlFor="wh-hours">
              <Input
                id="wh-hours"
                value={form.operatingHours ?? ''}
                onChange={(e) => setField('operatingHours', e.target.value)}
              />
            </Field>
            <Field label="Contact name" htmlFor="wh-cn">
              <Input
                id="wh-cn"
                value={form.contactName ?? ''}
                onChange={(e) => setField('contactName', e.target.value)}
              />
            </Field>
            <Field label="Contact email" htmlFor="wh-ce">
              <Input
                id="wh-ce"
                type="email"
                value={form.contactEmail ?? ''}
                onChange={(e) => setField('contactEmail', e.target.value)}
              />
            </Field>
            <Field label="Contact phone" htmlFor="wh-cp">
              <Input
                id="wh-cp"
                value={form.contactPhone ?? ''}
                onChange={(e) => setField('contactPhone', e.target.value)}
              />
            </Field>
            {isEdit ? (
              <FormGridFull>
                <Field
                  label="Warehouse manager"
                  htmlFor="wh-manager"
                  hint={
                    employees.length
                      ? 'Active employees assigned to this warehouse.'
                      : 'Assign employees to this warehouse first, then pick a manager.'
                  }
                >
                  <Select
                    id="wh-manager"
                    value={form.managerEmployeeId ?? ''}
                    onChange={(e) =>
                      setField('managerEmployeeId', e.target.value === '' ? null : e.target.value)
                    }
                    options={[
                      { value: '', label: 'No manager' },
                      ...employees.map((e) => ({
                        value: e.id,
                        label: `${e.firstName} ${e.lastName} (${e.employeeNumber})`,
                      })),
                    ]}
                  />
                </Field>
              </FormGridFull>
            ) : (
              <FormGridFull>
                <p className="text-sm text-muted-foreground">
                  Assign a warehouse manager after creating the warehouse and adding employees.
                </p>
              </FormGridFull>
            )}
            <FormGridFull>
              <Field label="Notes" htmlFor="wh-notes">
                <Textarea
                  id="wh-notes"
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
              <Link to={isEdit ? `/warehouses/${warehouseId}` : '/warehouses'}>
                <Button variant="secondary" type="button">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={saving}>
                {isEdit ? 'Save changes' : 'Create warehouse'}
              </Button>
            </FormActions>
          }
        >
          <p className="text-sm text-muted-foreground">
            Departments and job positions are managed from the warehouse detail page.
          </p>
        </FormSection>
      </FormPage>
    </div>
  )
}
