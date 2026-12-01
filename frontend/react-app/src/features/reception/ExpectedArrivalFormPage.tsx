import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Product, Warehouse } from '../../core/api/page.types'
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
import { productsApi } from '../product/product.api'
import { expectedArrivalsApi, type ReceptionSourceType } from './reception.api'
import { autoArrivalExternalRef } from '@/shared/lib/autoRef'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

type LineDraft = { productId: string; qtyExpected: string; lotHint: string }

export function ExpectedArrivalFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [warehouseId, setWarehouseId] = useState('')
  const [sourceType, setSourceType] = useState<ReceptionSourceType>('EXTERNAL')
  const [fromWarehouseId, setFromWarehouseId] = useState('')
  const [carrierRef, setCarrierRef] = useState('')
  const [dockHint, setDockHint] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<LineDraft[]>([{ productId: '', qtyExpected: '1', lotHint: '' }])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, pr] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        productsApi.list({ size: 100, status: 'ACTIVE' }),
      ])
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      setProducts(pr.content)
      const first = wh.content.find((w) => w.status === 'ACTIVE')
      if (first) setWarehouseId(first.id)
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
    if (!warehouseId) {
      setFormError('Warehouse is required')
      return
    }
    if (sourceType === 'INTER_WAREHOUSE' && !fromWarehouseId) {
      setFormError('From warehouse is required')
      return
    }
    const built = lines
      .filter((l) => l.productId && Number(l.qtyExpected) > 0)
      .map((l) => ({
        productId: l.productId,
        qtyExpected: Number(l.qtyExpected),
        lotHint: l.lotHint || undefined,
      }))
    if (built.length === 0) {
      setFormError('Add at least one line')
      return
    }
    setSaving(true)
    try {
      const created = await expectedArrivalsApi.create({
        warehouseId,
        sourceType,
        fromWarehouseId: sourceType === 'INTER_WAREHOUSE' ? fromWarehouseId : undefined,
        externalRef: autoArrivalExternalRef(),
        carrierRef: carrierRef || undefined,
        dockHint: dockHint || undefined,
        notes: notes || undefined,
        lines: built,
      })
      toast.success('Expected arrival created')
      void navigate(`/expected-arrivals/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Form unavailable" message={error}>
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
  const productOptions = [
    { value: '', label: 'Select product' },
    ...products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` })),
  ]

  return (
    <div className="grid gap-6">
      <BackNav to="/expected-arrivals" label="Expected arrivals" />
      <PageHeader
        title="New expected arrival"
        subtitle="Plan inbound quantities. Arrival number and reference are assigned automatically."
      />
      <FormPage onSubmit={submit}>
        <FormSection title="Header">
          <FormGrid>
            <Field label="Warehouse" htmlFor="ea-wh" required>
              <Select
                id="ea-wh"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                options={whOptions}
                required
              />
            </Field>
            <Field label="Source" htmlFor="ea-src" required>
              <Select
                id="ea-src"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as ReceptionSourceType)}
                options={[
                  { value: 'EXTERNAL', label: 'External transport' },
                  { value: 'INTER_WAREHOUSE', label: 'Another warehouse' },
                ]}
              />
            </Field>
            {sourceType === 'INTER_WAREHOUSE' ? (
              <Field label="From warehouse" htmlFor="ea-from" required>
                <Select
                  id="ea-from"
                  value={fromWarehouseId}
                  onChange={(e) => setFromWarehouseId(e.target.value)}
                  options={whOptions}
                  required
                />
              </Field>
            ) : null}
            <Field label="Carrier / BOL" htmlFor="ea-car" hint="Optional">
              <Input
                id="ea-car"
                value={carrierRef}
                onChange={(e) => setCarrierRef(e.target.value)}
                placeholder="Optional"
              />
            </Field>
            <Field label="Dock hint" htmlFor="ea-dock" hint="Optional preferred dock">
              <Input id="ea-dock" value={dockHint} onChange={(e) => setDockHint(e.target.value)} />
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="ea-notes">
                <Textarea id="ea-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormSection title="Lines">
          <div className="grid gap-3">
            {lines.map((line, idx) => (
              <div key={idx} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-3">
                <Field label="Product" htmlFor={`ea-p-${idx}`}>
                  <Select
                    id={`ea-p-${idx}`}
                    value={line.productId}
                    onChange={(e) => {
                      const next = [...lines]
                      next[idx] = { ...line, productId: e.target.value }
                      setLines(next)
                    }}
                    options={productOptions}
                  />
                </Field>
                <Field label="Qty expected" htmlFor={`ea-q-${idx}`}>
                  <Input
                    id={`ea-q-${idx}`}
                    type="number"
                    min={0}
                    step="0.001"
                    value={line.qtyExpected}
                    onChange={(e) => {
                      const next = [...lines]
                      next[idx] = { ...line, qtyExpected: e.target.value }
                      setLines(next)
                    }}
                  />
                </Field>
                <Field label="Lot hint" htmlFor={`ea-l-${idx}`}>
                  <Input
                    id={`ea-l-${idx}`}
                    value={line.lotHint}
                    onChange={(e) => {
                      const next = [...lines]
                      next[idx] = { ...line, lotHint: e.target.value }
                      setLines(next)
                    }}
                  />
                </Field>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLines([...lines, { productId: '', qtyExpected: '1', lotHint: '' }])}
            >
              Add line
            </Button>
          </div>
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
