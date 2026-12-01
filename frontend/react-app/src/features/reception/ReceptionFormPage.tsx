import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { StorageLocation, Warehouse } from '../../core/api/page.types'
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
import { locationApi } from '../warehouse/location.api'
import { receptionsApi, type ReceptionSourceType } from './reception.api'
import { autoReceptionExternalRef } from '@/shared/lib/autoRef'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function ReceptionFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const expectedArrivalId = params.get('expectedArrivalId') || ''

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [warehouseId, setWarehouseId] = useState(params.get('warehouseId') || '')
  const [sourceType, setSourceType] = useState<ReceptionSourceType>('EXTERNAL')
  const [fromWarehouseId, setFromWarehouseId] = useState('')
  const [defaultLocationId, setDefaultLocationId] = useState('')
  const [carrierRef, setCarrierRef] = useState('')
  const [notes, setNotes] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const wh = await warehousesApi.list({ size: 100 })
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      if (!warehouseId) {
        const first = wh.content.find((w) => w.status === 'ACTIVE')
        if (first) setWarehouseId(first.id)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!warehouseId) {
      setLocations([])
      return
    }
    void locationApi
      .listLocationsByWarehouse(warehouseId)
      .then((locs) => {
        setLocations(locs)
        const staging = locs.find(
          (l) => l.status === 'ACTIVE' && (l.locationType === 'STAGING' || l.locationType === 'BIN'),
        )
        if (staging && !defaultLocationId) setDefaultLocationId(staging.id)
      })
      .catch((err) => setFormError(auth.problemMessage(err, 'Failed to load locations')))
  }, [auth, warehouseId, defaultLocationId])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!warehouseId && !expectedArrivalId) {
      setFormError('Warehouse is required')
      return
    }
    if (expectedArrivalId && !defaultLocationId) {
      setFormError('Default location is required when creating from expected arrival')
      return
    }
    setSaving(true)
    try {
      const created = await receptionsApi.create(
        expectedArrivalId
          ? {
              warehouseId: warehouseId || params.get('warehouseId') || '',
              expectedArrivalId,
              defaultLocationId,
            }
          : {
              warehouseId,
              sourceType,
              fromWarehouseId: sourceType === 'INTER_WAREHOUSE' ? fromWarehouseId : undefined,
              externalRef: autoReceptionExternalRef(),
              carrierRef: carrierRef || undefined,
              notes: notes || undefined,
            },
      )
      toast.success('Reception created')
      void navigate(`/receptions/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Reception form unavailable" message={error}>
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
  const locOptions = [
    { value: '', label: 'Select location' },
    ...locations.map((l) => ({
      value: l.id,
      label: `${l.fullCode} (${l.locationType}/${l.status})`,
    })),
  ]

  return (
    <div className="grid gap-6">
      <BackNav to="/receptions" label="Receptions" />
      <PageHeader
        title="New reception"
        subtitle={
          expectedArrivalId
            ? 'Created from an expected arrival — lines will be copied.'
            : 'Document number and ASN reference are assigned automatically. Add lines, then validate → approve → post.'
        }
      />
      <FormPage onSubmit={submit}>
        <FormSection title="Header">
          <FormGrid>
            {!expectedArrivalId ? (
              <>
                <Field label="Warehouse" htmlFor="rcp-wh" required>
                  <Select
                    id="rcp-wh"
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    options={whOptions}
                    required
                  />
                </Field>
                <Field label="Source" htmlFor="rcp-src">
                  <Select
                    id="rcp-src"
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value as ReceptionSourceType)}
                    options={[
                      { value: 'EXTERNAL', label: 'External transport' },
                      { value: 'INTER_WAREHOUSE', label: 'Another warehouse' },
                    ]}
                  />
                </Field>
                {sourceType === 'INTER_WAREHOUSE' ? (
                  <Field label="From warehouse" htmlFor="rcp-from" required>
                    <Select
                      id="rcp-from"
                      value={fromWarehouseId}
                      onChange={(e) => setFromWarehouseId(e.target.value)}
                      options={whOptions}
                      required
                    />
                  </Field>
                ) : null}
                <Field
                  label="Carrier / BOL"
                  htmlFor="rcp-car"
                  hint="Optional — ASN / external reference is generated for you"
                >
                  <Input
                    id="rcp-car"
                    value={carrierRef}
                    onChange={(e) => setCarrierRef(e.target.value)}
                    placeholder="Optional carrier or bill of lading"
                  />
                </Field>
                <FormGridFull>
                  <Field label="Notes" htmlFor="rcp-notes">
                    <Textarea
                      id="rcp-notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </Field>
                </FormGridFull>
              </>
            ) : (
              <Field label="Default putaway location" htmlFor="rcp-loc" required>
                <Select
                  id="rcp-loc"
                  value={defaultLocationId}
                  onChange={(e) => setDefaultLocationId(e.target.value)}
                  options={locOptions}
                  required
                />
              </Field>
            )}
          </FormGrid>
        </FormSection>
        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
        <FormActions>
          <Button type="submit" loading={saving}>
            Create reception
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
