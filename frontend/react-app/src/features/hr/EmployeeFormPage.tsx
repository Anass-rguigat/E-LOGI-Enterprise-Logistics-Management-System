import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Department, Employee, JobPosition, Warehouse } from '../../core/api/page.types'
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
import { employeesApi, type EmployeePayload } from './employees.api'
import { geoApi, type GeoOption } from './geo.api'
import {
  CONTRACT_TYPE_OPTIONS,
  EMPLOYMENT_STATUS_FORM,
  GENDER_OPTIONS,
  SHIFT_PATTERN_OPTIONS,
} from './hr.options'
import { departmentsApi, warehousesApi, positionsApi } from '../warehouse/warehouse.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

const empty: Partial<Employee> = {
  firstName: '',
  lastName: '',
  email: '',
  gender: 'UNSPECIFIED',
  contractType: 'PERMANENT',
  employmentStatus: 'ACTIVE',
  shiftPattern: 'DAY',
  notes: '',
  countryCode: 'MA',
}

function toSelectOptions(options: GeoOption[], placeholder: string) {
  return [{ value: '', label: placeholder }, ...options.map((o) => ({ value: o.value, label: o.label }))]
}

export function EmployeeFormPage() {
  const { employeeId } = useParams()
  const isEdit = Boolean(employeeId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<Partial<Employee>>(empty)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [countries, setCountries] = useState<GeoOption[]>([])
  const [nationalities, setNationalities] = useState<GeoOption[]>([])
  const [regions, setRegions] = useState<GeoOption[]>([])
  const [cities, setCities] = useState<GeoOption[]>([])
  const [postalCodes, setPostalCodes] = useState<GeoOption[]>([])
  const [geoLoading, setGeoLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, countryList, nationalityList] = await Promise.all([
        warehousesApi.list({ size: 100, status: 'ACTIVE' }),
        geoApi.countries(),
        geoApi.nationalities(),
      ])
      setWarehouses(wh.content)
      setCountries(countryList)
      setNationalities(nationalityList)

      if (employeeId) {
        const e = await employeesApi.get(employeeId)
        setForm(e)
        const [deps, pos] = await Promise.all([
          departmentsApi.list(e.warehouseId, { size: 100 }),
          positionsApi.list(e.departmentId, { size: 100 }),
        ])
        setDepartments(deps.content)
        setPositions(pos.content)
        if (e.countryCode) {
          const regionList = await geoApi.regions(e.countryCode)
          setRegions(regionList)
          if (e.region) {
            const cityList = await geoApi.cities(e.countryCode, e.region)
            setCities(cityList)
            if (e.city) {
              const postalList = await geoApi.postalCodes(e.countryCode, e.region, e.city)
              setPostalCodes(postalList)
            }
          }
        }
      } else if (wh.content[0]) {
        setForm((prev) => ({ ...prev, warehouseId: wh.content[0].id, countryCode: 'MA' }))
        const regionList = await geoApi.regions('MA')
        setRegions(regionList)
        const deps = await departmentsApi.list(wh.content[0].id, { size: 100 })
        setDepartments(deps.content)
        if (deps.content[0]) {
          setForm((prev) => ({
            ...prev,
            warehouseId: wh.content[0].id,
            departmentId: deps.content[0].id,
          }))
          const pos = await positionsApi.list(deps.content[0].id, { size: 100 })
          setPositions(pos.content)
          if (pos.content[0]) {
            setForm((prev) => ({ ...prev, positionId: pos.content[0].id }))
          }
        }
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load employee form'))
    } finally {
      setLoading(false)
    }
  }, [auth, employeeId])

  useEffect(() => {
    void load()
  }, [load])

  async function onWarehouseChange(id: string) {
    setForm((prev) => ({
      ...prev,
      warehouseId: id,
      departmentId: undefined,
      positionId: undefined,
    }))
    setPositions([])
    if (!id) {
      setDepartments([])
      return
    }
    const deps = await departmentsApi.list(id, { size: 100 })
    setDepartments(deps.content)
    if (deps.content[0]) {
      const pos = await positionsApi.list(deps.content[0].id, { size: 100 })
      setPositions(pos.content)
      setForm((prev) => ({
        ...prev,
        departmentId: deps.content[0].id,
        positionId: pos.content[0]?.id,
      }))
    }
  }

  async function onDepartmentChange(id: string) {
    setForm((prev) => ({ ...prev, departmentId: id, positionId: undefined }))
    if (!id) {
      setPositions([])
      return
    }
    const pos = await positionsApi.list(id, { size: 100 })
    setPositions(pos.content)
    setForm((prev) => ({ ...prev, positionId: pos.content[0]?.id }))
  }

  async function onCountryChange(code: string) {
    setForm((prev) => ({
      ...prev,
      countryCode: code || null,
      region: null,
      city: null,
      postalCode: null,
    }))
    setRegions([])
    setCities([])
    setPostalCodes([])
    if (!code) return
    setGeoLoading(true)
    try {
      setRegions(await geoApi.regions(code))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load regions'))
    } finally {
      setGeoLoading(false)
    }
  }

  async function onRegionChange(region: string) {
    setForm((prev) => ({
      ...prev,
      region: region || null,
      city: null,
      postalCode: null,
    }))
    setCities([])
    setPostalCodes([])
    if (!region || !form.countryCode) return
    setGeoLoading(true)
    try {
      setCities(await geoApi.cities(form.countryCode, region))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load cities'))
    } finally {
      setGeoLoading(false)
    }
  }

  async function onCityChange(city: string) {
    setForm((prev) => ({
      ...prev,
      city: city || null,
      postalCode: null,
    }))
    setPostalCodes([])
    if (!city || !form.countryCode || !form.region) return
    setGeoLoading(true)
    try {
      setPostalCodes(await geoApi.postalCodes(form.countryCode, form.region, city))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load postal codes'))
    } finally {
      setGeoLoading(false)
    }
  }

  function setField<K extends keyof Employee>(key: K, value: Employee[K] | string | null) {
    setForm((prev) => ({ ...prev, [key]: value as Employee[K] }))
  }

  const warehouseOptions = useMemo(
    () => warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
    [warehouses],
  )
  const departmentOptions = useMemo(
    () => departments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` })),
    [departments],
  )
  const positionOptions = useMemo(
    () => positions.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
    [positions],
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (
      !form.firstName?.trim() ||
      !form.lastName?.trim() ||
      !form.email?.trim() ||
      !form.warehouseId ||
      !form.departmentId ||
      !form.positionId
    ) {
      setFormError('Name, email, warehouse, department, and position are required')
      return
    }
    setSaving(true)
    try {
      const payload: EmployeePayload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        maidenName: form.maidenName || undefined,
        email: form.email.trim(),
        personalEmail: form.personalEmail || undefined,
        phone: form.phone || undefined,
        mobile: form.mobile || undefined,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || 'UNSPECIFIED',
        nationalId: form.nationalId || undefined,
        nationality: form.nationality || undefined,
        addressLine1: form.addressLine1 || undefined,
        addressLine2: form.addressLine2 || undefined,
        city: form.city || undefined,
        region: form.region || undefined,
        postalCode: form.postalCode || undefined,
        countryCode: form.countryCode || undefined,
        contractType: form.contractType || 'PERMANENT',
        employmentStatus: form.employmentStatus || 'ACTIVE',
        warehouseId: form.warehouseId,
        departmentId: form.departmentId,
        positionId: form.positionId,
        managerEmployeeId: form.managerEmployeeId || null,
        shiftPattern: form.shiftPattern || 'DAY',
        notes: form.notes || '',
      }
      const saved = isEdit
        ? await employeesApi.update(employeeId!, payload)
        : await employeesApi.create(payload)
      toast.success(isEdit ? 'Employee updated' : `Employee created (${saved.employeeNumber})`)
      void navigate(`/employees/${saved.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  const backTo = isEdit ? `/employees/${employeeId}` : '/employees'

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Employee form unavailable" message={error}>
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
        title={isEdit ? 'Edit employee' : 'Create employee'}
        subtitle="Full HR record with warehouse, department, and job position."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Identity">
          <FormGrid>
            {isEdit ? (
              <Field label="Employee number" htmlFor="emp-num" hint="Assigned automatically">
                <Input id="emp-num" value={form.employeeNumber ?? ''} disabled readOnly />
              </Field>
            ) : (
              <FormGridFull>
                <p className="text-sm text-muted-foreground">
                  Employee number is generated automatically on save (e.g. EMP-00003).
                </p>
              </FormGridFull>
            )}
            <Field label="Gender" htmlFor="emp-gender">
              <Select
                id="emp-gender"
                value={form.gender ?? 'UNSPECIFIED'}
                onChange={(e) => setField('gender', e.target.value)}
                options={[...GENDER_OPTIONS]}
              />
            </Field>
            <Field label="First name" htmlFor="emp-first" required>
              <Input
                id="emp-first"
                value={form.firstName ?? ''}
                onChange={(e) => setField('firstName', e.target.value)}
                required
              />
            </Field>
            <Field label="Last name" htmlFor="emp-last" required>
              <Input
                id="emp-last"
                value={form.lastName ?? ''}
                onChange={(e) => setField('lastName', e.target.value)}
                required
              />
            </Field>
            <Field label="Maiden name" htmlFor="emp-maiden">
              <Input
                id="emp-maiden"
                value={form.maidenName ?? ''}
                onChange={(e) => setField('maidenName', e.target.value)}
              />
            </Field>
            <Field label="Date of birth" htmlFor="emp-dob">
              <Input
                id="emp-dob"
                type="date"
                value={form.dateOfBirth ?? ''}
                onChange={(e) => setField('dateOfBirth', e.target.value || null)}
              />
            </Field>
            <Field label="National ID (CIN)" htmlFor="emp-nid">
              <Input
                id="emp-nid"
                value={form.nationalId ?? ''}
                onChange={(e) => setField('nationalId', e.target.value)}
              />
            </Field>
            <Field label="Nationality" htmlFor="emp-nat">
              <Select
                id="emp-nat"
                value={form.nationality ?? ''}
                onChange={(e) => setField('nationality', e.target.value || null)}
                options={toSelectOptions(nationalities, 'Select nationality')}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Contact">
          <FormGrid>
            <Field label="Work email" htmlFor="emp-email" required>
              <Input
                id="emp-email"
                type="email"
                value={form.email ?? ''}
                onChange={(e) => setField('email', e.target.value)}
                required
              />
            </Field>
            <Field label="Personal email" htmlFor="emp-pemail">
              <Input
                id="emp-pemail"
                type="email"
                value={form.personalEmail ?? ''}
                onChange={(e) => setField('personalEmail', e.target.value)}
              />
            </Field>
            <Field label="Phone" htmlFor="emp-phone">
              <Input
                id="emp-phone"
                value={form.phone ?? ''}
                onChange={(e) => setField('phone', e.target.value)}
              />
            </Field>
            <Field label="Mobile" htmlFor="emp-mobile">
              <Input
                id="emp-mobile"
                value={form.mobile ?? ''}
                onChange={(e) => setField('mobile', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection
          title="Address"
          description={geoLoading ? 'Loading location options…' : 'Select country, then region, city, and postal code.'}
        >
          <FormGrid>
            <Field label="Country" htmlFor="emp-cc">
              <Select
                id="emp-cc"
                value={form.countryCode ?? ''}
                onChange={(e) => void onCountryChange(e.target.value)}
                options={toSelectOptions(countries, 'Select country')}
              />
            </Field>
            <Field label="Region" htmlFor="emp-region">
              <Select
                id="emp-region"
                value={form.region ?? ''}
                onChange={(e) => void onRegionChange(e.target.value)}
                options={toSelectOptions(regions, 'Select region')}
              />
            </Field>
            <Field label="City" htmlFor="emp-city">
              <Select
                id="emp-city"
                value={form.city ?? ''}
                onChange={(e) => void onCityChange(e.target.value)}
                options={toSelectOptions(cities, 'Select city')}
              />
            </Field>
            <Field
              label="Postal code"
              htmlFor="emp-postal"
              hint={postalCodes.length ? undefined : 'Enter manually when no options are listed'}
            >
              {postalCodes.length > 0 ? (
                <Select
                  id="emp-postal"
                  value={form.postalCode ?? ''}
                  onChange={(e) => setField('postalCode', e.target.value || null)}
                  options={toSelectOptions(postalCodes, 'Select postal code')}
                />
              ) : (
                <Input
                  id="emp-postal"
                  value={form.postalCode ?? ''}
                  onChange={(e) => setField('postalCode', e.target.value || null)}
                  placeholder="Postal code"
                  disabled={!form.city}
                />
              )}
            </Field>
            <FormGridFull>
              <Field label="Address line 1" htmlFor="emp-a1">
                <Input
                  id="emp-a1"
                  value={form.addressLine1 ?? ''}
                  onChange={(e) => setField('addressLine1', e.target.value)}
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Address line 2" htmlFor="emp-a2">
                <Input
                  id="emp-a2"
                  value={form.addressLine2 ?? ''}
                  onChange={(e) => setField('addressLine2', e.target.value)}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormSection title="Employment & placement">
          <FormGrid>
            <Field label="Warehouse" htmlFor="emp-wh" required>
              <Select
                id="emp-wh"
                value={form.warehouseId ?? ''}
                onChange={(e) => void onWarehouseChange(e.target.value)}
                options={warehouseOptions}
              />
            </Field>
            <Field label="Department" htmlFor="emp-dep" required>
              <Select
                id="emp-dep"
                value={form.departmentId ?? ''}
                onChange={(e) => void onDepartmentChange(e.target.value)}
                options={departmentOptions}
              />
            </Field>
            <Field label="Position" htmlFor="emp-pos" required>
              <Select
                id="emp-pos"
                value={form.positionId ?? ''}
                onChange={(e) => setField('positionId', e.target.value)}
                options={positionOptions}
              />
            </Field>
            <Field label="Status" htmlFor="emp-status">
              <Select
                id="emp-status"
                value={form.employmentStatus ?? 'ACTIVE'}
                onChange={(e) => setField('employmentStatus', e.target.value)}
                options={[...EMPLOYMENT_STATUS_FORM]}
              />
            </Field>
            <Field label="Contract type" htmlFor="emp-contract">
              <Select
                id="emp-contract"
                value={form.contractType ?? 'PERMANENT'}
                onChange={(e) => setField('contractType', e.target.value)}
                options={[...CONTRACT_TYPE_OPTIONS]}
              />
            </Field>
            <Field label="Shift pattern" htmlFor="emp-shift">
              <Select
                id="emp-shift"
                value={form.shiftPattern ?? 'DAY'}
                onChange={(e) => setField('shiftPattern', e.target.value)}
                options={[...SHIFT_PATTERN_OPTIONS]}
              />
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="emp-notes">
                <Textarea
                  id="emp-notes"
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
                {isEdit ? 'Save changes' : 'Create employee'}
              </Button>
            </FormActions>
          }
        >
          <p className="text-sm text-muted-foreground">
            User invite is a separate step from the employee detail page or Users.
          </p>
        </FormSection>
      </FormPage>
    </div>
  )
}
