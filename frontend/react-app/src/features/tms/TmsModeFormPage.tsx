import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  Checkbox,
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
  tmsModesApi,
  type TmsMode,
  type TmsModeCategory,
  type TmsModePayload,
} from './tms.api'

const CATEGORY_OPTIONS: { value: TmsModeCategory; label: string }[] = [
  { value: 'LAND', label: 'Land' },
  { value: 'AIR', label: 'Air' },
  { value: 'SEA', label: 'Sea' },
  { value: 'RAIL', label: 'Rail' },
  { value: 'MULTIMODAL', label: 'Multimodal' },
  { value: 'OTHER', label: 'Other' },
]

type ModeFormState = {
  name: string
  description: string
  category: TmsModeCategory
  avgSpeedKmh: string
  maxSpeedKmh: string
  costPerKm: string
  costPerHour: string
  co2GPerKm: string
  defaultLoadMinutes: string
  defaultUnloadMinutes: string
  transitBufferPct: string
  requiresDriver: boolean
  requiresVehicle: boolean
  hazmatAllowed: boolean
  refrigeratedCapable: boolean
  notes: string
  active: boolean
}

const emptyForm = (): ModeFormState => ({
  name: '',
  description: '',
  category: 'LAND',
  avgSpeedKmh: '60',
  maxSpeedKmh: '90',
  costPerKm: '1.2',
  costPerHour: '45',
  co2GPerKm: '120',
  defaultLoadMinutes: '45',
  defaultUnloadMinutes: '45',
  transitBufferPct: '15',
  requiresDriver: true,
  requiresVehicle: true,
  hazmatAllowed: false,
  refrigeratedCapable: false,
  notes: '',
  active: true,
})

function fromMode(m: TmsMode): ModeFormState {
  return {
    name: m.name,
    description: m.description || '',
    category: m.category || 'LAND',
    avgSpeedKmh: m.avgSpeedKmh != null ? String(m.avgSpeedKmh) : '',
    maxSpeedKmh: m.maxSpeedKmh != null ? String(m.maxSpeedKmh) : '',
    costPerKm: m.costPerKm != null ? String(m.costPerKm) : '0',
    costPerHour: m.costPerHour != null ? String(m.costPerHour) : '0',
    co2GPerKm: m.co2GPerKm != null ? String(m.co2GPerKm) : '0',
    defaultLoadMinutes: String(m.defaultLoadMinutes ?? 30),
    defaultUnloadMinutes: String(m.defaultUnloadMinutes ?? 30),
    transitBufferPct: m.transitBufferPct != null ? String(m.transitBufferPct) : '10',
    requiresDriver: m.requiresDriver,
    requiresVehicle: m.requiresVehicle,
    hazmatAllowed: m.hazmatAllowed,
    refrigeratedCapable: m.refrigeratedCapable,
    notes: m.notes || '',
    active: m.active,
  }
}

function numOrUndef(v: string): number | undefined {
  const t = v.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

function toPayload(form: ModeFormState): TmsModePayload {
  return {
    name: form.name.trim(),
    description: form.description.trim() || undefined,
    category: form.category,
    avgSpeedKmh: numOrUndef(form.avgSpeedKmh) ?? null,
    maxSpeedKmh: numOrUndef(form.maxSpeedKmh) ?? null,
    costPerKm: numOrUndef(form.costPerKm) ?? 0,
    costPerHour: numOrUndef(form.costPerHour) ?? 0,
    co2GPerKm: numOrUndef(form.co2GPerKm) ?? 0,
    defaultLoadMinutes: numOrUndef(form.defaultLoadMinutes) ?? 30,
    defaultUnloadMinutes: numOrUndef(form.defaultUnloadMinutes) ?? 30,
    transitBufferPct: numOrUndef(form.transitBufferPct) ?? 10,
    requiresDriver: form.requiresDriver,
    requiresVehicle: form.requiresVehicle,
    hazmatAllowed: form.hazmatAllowed,
    refrigeratedCapable: form.refrigeratedCapable,
    notes: form.notes.trim() || undefined,
    active: form.active,
  }
}

export function TmsModeFormPage() {
  const { modeId } = useParams<{ modeId: string }>()
  const isEdit = Boolean(modeId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [mode, setMode] = useState<TmsMode | null>(null)
  const [form, setForm] = useState<ModeFormState>(emptyForm)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      if (modeId) {
        const existing = await tmsModesApi.get(modeId)
        setMode(existing)
        setForm(fromMode(existing))
      } else {
        setMode(null)
        setForm(emptyForm())
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load mode form'))
    } finally {
      setLoading(false)
    }
  }, [auth, modeId])

  useEffect(() => {
    void load()
  }, [load])

  function patchForm<K extends keyof ModeFormState>(key: K, value: ModeFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.name.trim()) {
      toast.danger('Name is required')
      return
    }
    if (!numOrUndef(form.avgSpeedKmh)) {
      toast.danger('Average speed is required')
      return
    }
    setSaving(true)
    try {
      const payload = toPayload(form)
      if (isEdit && modeId) {
        const updated = await tmsModesApi.update(modeId, payload)
        toast.success(`${updated.code} updated`)
      } else {
        if (!orgId) throw new Error('Organisation missing')
        const created = await tmsModesApi.create({ ...payload, organisationId: orgId })
        toast.success(`Mode ${created.code} created`)
      }
      void navigate('/tms/modes')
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

  return (
    <section className="space-y-4">
      <BackNav to="/tms/modes" label="Back to modes" />
      <PageHeader
        title={isEdit ? `Edit ${mode?.code ?? 'mode'}` : 'New transport mode'}
        subtitle={
          mode?.systemMode
            ? 'System mode — code is locked; tune operational parameters for your network.'
            : 'Codes are assigned automatically (MOD-#####). Parameters drive ETA, cost and capacity planning.'
        }
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Identity" description="How this mode appears in planning and trip forms.">
          <FormGrid>
            <Field label="Name" required>
              <Input
                value={form.name}
                onChange={(e) => patchForm('name', e.target.value)}
                placeholder="e.g. Express road"
              />
            </Field>
            <Field label="Category">
              <Select
                value={form.category}
                onChange={(e) => patchForm('category', e.target.value as TmsModeCategory)}
                options={CATEGORY_OPTIONS}
              />
            </Field>
            <Field label="Status">
              <Select
                value={form.active ? 'true' : 'false'}
                onChange={(e) => patchForm('active', e.target.value === 'true')}
                options={[
                  { value: 'true', label: 'Active' },
                  { value: 'false', label: 'Inactive' },
                ]}
              />
            </Field>
            {isEdit && mode ? (
              <Field label="Code">
                <Input value={mode.code} disabled />
              </Field>
            ) : null}
            <FormGridFull>
              <Field label="Description">
                <Textarea
                  value={form.description}
                  onChange={(e) => patchForm('description', e.target.value)}
                  rows={3}
                  placeholder="When to use this mode…"
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormSection title="Speed & cost" description="Used for trip distance ETA and transport costing.">
          <FormGrid>
            <Field label="Avg speed (km/h)" required>
              <Input
                value={form.avgSpeedKmh}
                onChange={(e) => patchForm('avgSpeedKmh', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Max speed (km/h)">
              <Input
                value={form.maxSpeedKmh}
                onChange={(e) => patchForm('maxSpeedKmh', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Cost per km">
              <Input
                value={form.costPerKm}
                onChange={(e) => patchForm('costPerKm', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Cost per hour">
              <Input
                value={form.costPerHour}
                onChange={(e) => patchForm('costPerHour', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="CO₂ g per km">
              <Input
                value={form.co2GPerKm}
                onChange={(e) => patchForm('co2GPerKm', e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Transit buffer %">
              <Input
                value={form.transitBufferPct}
                onChange={(e) => patchForm('transitBufferPct', e.target.value)}
                inputMode="decimal"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Handling times" description="Default load and unload durations on trip stops.">
          <FormGrid>
            <Field label="Default load (min)">
              <Input
                value={form.defaultLoadMinutes}
                onChange={(e) => patchForm('defaultLoadMinutes', e.target.value)}
                inputMode="numeric"
              />
            </Field>
            <Field label="Default unload (min)">
              <Input
                value={form.defaultUnloadMinutes}
                onChange={(e) => patchForm('defaultUnloadMinutes', e.target.value)}
                inputMode="numeric"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Capabilities" description="Constraints for vehicle and shipment assignment.">
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ['requiresDriver', 'Requires driver'],
                ['requiresVehicle', 'Requires vehicle'],
                ['hazmatAllowed', 'Hazmat allowed'],
                ['refrigeratedCapable', 'Refrigerated capable'],
              ] as const
            ).map(([key, label]) => (
              <Checkbox
                key={key}
                checked={form[key]}
                onChange={(e) => patchForm(key, e.target.checked)}
              >
                {label}
              </Checkbox>
            ))}
          </div>
        </FormSection>

        <FormSection title="Notes">
          <Field label="Internal notes">
            <Textarea
              value={form.notes}
              onChange={(e) => patchForm('notes', e.target.value)}
              rows={3}
              placeholder="Planner notes…"
            />
          </Field>
        </FormSection>

        <FormActions>
          <Button type="button" variant="secondary" onClick={() => void navigate('/tms/modes')}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Create mode'}
          </Button>
        </FormActions>
      </FormPage>
    </section>
  )
}
