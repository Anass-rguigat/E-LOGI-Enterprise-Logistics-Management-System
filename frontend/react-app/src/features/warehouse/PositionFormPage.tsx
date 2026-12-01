import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { JobPosition } from '../../core/api/page.types'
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
import { departmentsApi, positionsApi } from './warehouse.api'
import {
  JOB_FAMILY_OPTIONS,
  POSITION_STATUS_FORM,
  SENIORITY_OPTIONS,
  SHIFT_PATTERN_OPTIONS,
} from './warehouse.options'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function PositionFormPage() {
  const { departmentId, positionId } = useParams()
  const isEdit = Boolean(positionId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<Partial<JobPosition>>({
    code: '',
    name: '',
    status: 'ACTIVE',
    jobFamily: 'OPERATIONS',
    seniorityLevel: 'STANDARD',
    supervisory: false,
    requiresForkliftCertification: false,
    requiresHazmatTraining: false,
    shiftPattern: 'DAY',
    description: '',
  })
  const [parentDepartmentId, setParentDepartmentId] = useState(departmentId ?? '')
  const [departmentOptions, setDepartmentOptions] = useState<{ value: string; label: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (!isEdit) {
        const departments = await departmentsApi.listAll({ size: 100, status: 'ACTIVE' })
        setDepartmentOptions(
          departments.content.map((d) => ({
            value: d.id,
            label: `${d.code} — ${d.name}${d.warehouseCode ? ` (${d.warehouseCode})` : ''}`,
          })),
        )
        if (departmentId) setParentDepartmentId(departmentId)
        else if (departments.content[0] && !parentDepartmentId) {
          setParentDepartmentId(departments.content[0].id)
        }
      }
      if (positionId) {
        const p = await positionsApi.get(positionId)
        setForm(p)
        setParentDepartmentId(p.departmentId)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load position form'))
    } finally {
      setLoading(false)
    }
  }, [auth, departmentId, isEdit, parentDepartmentId, positionId])

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount / id change
  }, [departmentId, positionId])

  function setField<K extends keyof JobPosition>(
    key: K,
    value: JobPosition[K] | string | number | boolean | null,
  ) {
    setForm((prev) => ({ ...prev, [key]: value as JobPosition[K] }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!form.code?.trim() || !form.name?.trim()) {
      setFormError('Code and name are required')
      return
    }
    const targetDepartmentId = parentDepartmentId || departmentId
    if (!isEdit && !targetDepartmentId) {
      setFormError('Select a department')
      return
    }
    setSaving(true)
    try {
      const payload = {
        code: form.code!.trim(),
        name: form.name!.trim(),
        status: form.status || 'ACTIVE',
        jobFamily: form.jobFamily || 'OPERATIONS',
        seniorityLevel: form.seniorityLevel || 'STANDARD',
        supervisory: Boolean(form.supervisory),
        requiresForkliftCertification: Boolean(form.requiresForkliftCertification),
        requiresHazmatTraining: Boolean(form.requiresHazmatTraining),
        headcountPlanned: form.headcountPlanned ?? undefined,
        shiftPattern: form.shiftPattern || 'DAY',
        description: form.description || '',
      }
      const saved = isEdit
        ? await positionsApi.update(positionId!, payload)
        : await positionsApi.create(targetDepartmentId!, payload)
      toast.success(isEdit ? 'Position updated' : 'Position created')
      void navigate(`/positions/${saved.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  const backTo = isEdit
    ? `/positions/${positionId}`
    : departmentId
      ? `/departments/${departmentId}`
      : '/positions'

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Position unavailable" message={error}>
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
        title={isEdit ? 'Edit position' : 'Create position'}
        subtitle="Job / work poste inside a department."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Basics">
          <FormGrid>
            {!isEdit ? (
              <FormGridFull>
                <Field label="Department" htmlFor="pos-dep" required>
                  <Select
                    id="pos-dep"
                    value={parentDepartmentId}
                    onChange={(e) => setParentDepartmentId(e.target.value)}
                    options={departmentOptions}
                  />
                </Field>
              </FormGridFull>
            ) : null}
            <Field label="Code" htmlFor="pos-code" required>
              <Input
                id="pos-code"
                value={form.code ?? ''}
                onChange={(e) => setField('code', e.target.value.toUpperCase())}
                required
              />
            </Field>
            <Field label="Status" htmlFor="pos-status">
              <Select
                id="pos-status"
                value={form.status ?? 'ACTIVE'}
                onChange={(e) => setField('status', e.target.value)}
                options={[...POSITION_STATUS_FORM]}
              />
            </Field>
            <FormGridFull>
              <Field label="Name" htmlFor="pos-name" required>
                <Input
                  id="pos-name"
                  value={form.name ?? ''}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </Field>
            </FormGridFull>
            <Field label="Job family" htmlFor="pos-family">
              <Select
                id="pos-family"
                value={form.jobFamily ?? 'OPERATIONS'}
                onChange={(e) => setField('jobFamily', e.target.value)}
                options={[...JOB_FAMILY_OPTIONS]}
              />
            </Field>
            <Field label="Seniority" htmlFor="pos-seniority">
              <Select
                id="pos-seniority"
                value={form.seniorityLevel ?? 'STANDARD'}
                onChange={(e) => setField('seniorityLevel', e.target.value)}
                options={[...SENIORITY_OPTIONS]}
              />
            </Field>
            <Field label="Shift pattern" htmlFor="pos-shift">
              <Select
                id="pos-shift"
                value={form.shiftPattern ?? 'DAY'}
                onChange={(e) => setField('shiftPattern', e.target.value)}
                options={[...SHIFT_PATTERN_OPTIONS]}
              />
            </Field>
            <Field label="Headcount planned" htmlFor="pos-hc">
              <Input
                id="pos-hc"
                type="number"
                value={form.headcountPlanned ?? ''}
                onChange={(e) =>
                  setField(
                    'headcountPlanned',
                    e.target.value === '' ? null : Number(e.target.value),
                  )
                }
              />
            </Field>
            <FormGridFull>
              <Field label="Description" htmlFor="pos-desc">
                <Textarea
                  id="pos-desc"
                  rows={3}
                  value={form.description ?? ''}
                  onChange={(e) => setField('description', e.target.value)}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormSection title="Requirements">
          <FormGrid>
            <Field label="Supervisory" htmlFor="pos-sup">
              <Select
                id="pos-sup"
                value={form.supervisory ? 'true' : 'false'}
                onChange={(e) => setField('supervisory', e.target.value === 'true')}
                options={[
                  { value: 'false', label: 'No' },
                  { value: 'true', label: 'Yes' },
                ]}
              />
            </Field>
            <Field label="Forklift certification" htmlFor="pos-fork">
              <Select
                id="pos-fork"
                value={form.requiresForkliftCertification ? 'true' : 'false'}
                onChange={(e) =>
                  setField('requiresForkliftCertification', e.target.value === 'true')
                }
                options={[
                  { value: 'false', label: 'Not required' },
                  { value: 'true', label: 'Required' },
                ]}
              />
            </Field>
            <Field label="Hazmat training" htmlFor="pos-haz">
              <Select
                id="pos-haz"
                value={form.requiresHazmatTraining ? 'true' : 'false'}
                onChange={(e) => setField('requiresHazmatTraining', e.target.value === 'true')}
                options={[
                  { value: 'false', label: 'Not required' },
                  { value: 'true', label: 'Required' },
                ]}
              />
            </Field>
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
                {isEdit ? 'Save changes' : 'Create position'}
              </Button>
            </FormActions>
          }
        >
          <p className="text-sm text-muted-foreground">
            {isEdit
              ? 'Department assignment cannot be changed from this form.'
              : 'Choose the department this job position belongs to.'}
          </p>
        </FormSection>
      </FormPage>
    </div>
  )
}
