import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { ProductCategory, UnitOfMeasure } from '../../core/api/page.types'
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { productCategoriesApi, productsApi, unitsOfMeasureApi } from './product.api'
import {
  formatStorageRequirements,
  parseStorageRequirements,
  PRODUCT_STATUS_FORM,
  STORAGE_REQUIREMENT_OPTIONS,
} from './product.options'
import { TRACKING_MODE_OPTIONS } from './product.options'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

type FormState = {
  name: string
  description: string
  categoryId: string
  unitOfMeasureId: string
  internalRef: string
  qrPayload: string
  standardCost: string
  currency: string
  status: string
  trackingMode: string
  shelfLifeDays: string
  minStock: string
  maxStock: string
  weightKg: string
  lengthCm: string
  widthCm: string
  heightCm: string
  storageCodes: string[]
  notes: string
}

const empty: FormState = {
  name: '',
  description: '',
  categoryId: '',
  unitOfMeasureId: '',
  internalRef: '',
  qrPayload: '',
  standardCost: '',
  currency: 'MAD',
  status: 'ACTIVE',
  trackingMode: 'NONE',
  shelfLifeDays: '',
  minStock: '',
  maxStock: '',
  weightKg: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  storageCodes: [],
  notes: '',
}

function numOrNull(value: string): number | null {
  if (!value.trim()) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function ProductFormPage() {
  const { productId } = useParams()
  const isEdit = Boolean(productId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<FormState>(empty)
  const [sku, setSku] = useState('')
  const [barcode, setBarcode] = useState('')
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [units, setUnits] = useState<UnitOfMeasure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [cats, uoms] = await Promise.all([
        productCategoriesApi.listActive(),
        unitsOfMeasureApi.listActive(),
      ])
      setCategories(cats)
      setUnits(uoms)

      if (productId) {
        const product = await productsApi.get(productId)
        setSku(product.sku)
        setBarcode(product.barcode || '')
        setForm({
          name: product.name,
          description: product.description || '',
          categoryId: product.categoryId || '',
          unitOfMeasureId: product.unitOfMeasureId,
          internalRef: product.internalRef || '',
          qrPayload: product.qrPayload || '',
          standardCost: product.standardCost != null ? String(product.standardCost) : '',
          currency: product.currency || 'MAD',
          status: product.status || 'ACTIVE',
          trackingMode: product.trackingMode || 'NONE',
          shelfLifeDays: product.shelfLifeDays != null ? String(product.shelfLifeDays) : '',
          minStock: product.minStock != null ? String(product.minStock) : '',
          maxStock: product.maxStock != null ? String(product.maxStock) : '',
          weightKg: product.weightKg != null ? String(product.weightKg) : '',
          lengthCm: product.lengthCm != null ? String(product.lengthCm) : '',
          widthCm: product.widthCm != null ? String(product.widthCm) : '',
          heightCm: product.heightCm != null ? String(product.heightCm) : '',
          storageCodes: parseStorageRequirements(product.storageRequirements),
          notes: product.notes || '',
        })
      } else if (uoms[0]) {
        setForm((prev) => ({ ...prev, unitOfMeasureId: uoms[0].id }))
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load product form'))
    } finally {
      setLoading(false)
    }
  }, [auth, productId])

  useEffect(() => {
    void load()
  }, [load])

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function toggleStorage(code: string) {
    setForm((prev) => {
      const has = prev.storageCodes.includes(code)
      return {
        ...prev,
        storageCodes: has
          ? prev.storageCodes.filter((c) => c !== code)
          : [...prev.storageCodes, code],
      }
    })
  }

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'No category' },
      ...categories.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
    ],
    [categories],
  )
  const unitOptions = useMemo(
    () => [
      { value: '', label: 'Select unit' },
      ...units.map((u) => ({ value: u.id, label: `${u.code} — ${u.name}` })),
    ],
    [units],
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!form.name.trim()) {
      setFormError('Name is required')
      return
    }
    if (!form.unitOfMeasureId) {
      setFormError('Unit of measure is required — add one under Categories & units first')
      return
    }
    const minStock = numOrNull(form.minStock)
    const maxStock = numOrNull(form.maxStock)
    if (minStock != null && maxStock != null && maxStock < minStock) {
      setFormError('Max stock must be >= min stock')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        categoryId: form.categoryId || null,
        unitOfMeasureId: form.unitOfMeasureId,
        internalRef: form.internalRef.trim() || null,
        qrPayload: form.qrPayload.trim() || null,
        standardCost: numOrNull(form.standardCost),
        currency: form.currency.trim() || 'MAD',
        status: form.status,
        minStock,
        maxStock,
        weightKg: numOrNull(form.weightKg),
        lengthCm: numOrNull(form.lengthCm),
        widthCm: numOrNull(form.widthCm),
        heightCm: numOrNull(form.heightCm),
        storageRequirements: formatStorageRequirements(form.storageCodes),
        notes: form.notes,
        trackingMode: form.trackingMode,
        shelfLifeDays: numOrNull(form.shelfLifeDays),
      }
      if (isEdit && productId) {
        await productsApi.update(productId, payload)
        toast.success('Product updated')
        void navigate(`/products/${productId}`)
      } else {
        const created = await productsApi.create(payload)
        toast.success('Product created')
        void navigate(`/products/${created.id}`)
      }
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Product form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  if (!isEdit && units.length === 0) {
    return (
      <div className="grid gap-6">
        <BackNav to="/products" label="Products" />
        <PageHeader
          title="Create product"
          subtitle="Add at least one unit of measure before creating products."
        />
        <EmptyState
          title="No units of measure yet"
          message="Units (Piece, Box, kg…) are required. Categories are optional but help organize the catalog."
        >
          <Link to="/product-catalog">
            <Button type="button">Set up categories & units</Button>
          </Link>
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/products" label="Products" />
      <PageHeader
        title={isEdit ? 'Edit product' : 'Create product'}
        subtitle={
          isEdit
            ? `${sku}${barcode ? ` · ${barcode}` : ''}`
            : 'Inactive products cannot be used in warehouse operations.'
        }
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Identity">
          <FormGrid>
            {isEdit ? (
              <>
                <Field label="SKU" htmlFor="prd-sku-ro" hint="System-generated, not editable">
                  <Input id="prd-sku-ro" value={sku} readOnly disabled />
                </Field>
                <Field
                  label="Barcode"
                  htmlFor="prd-barcode-ro"
                  hint="For warehouse scanners — system-generated"
                >
                  <Input id="prd-barcode-ro" value={barcode || '—'} readOnly disabled />
                </Field>
              </>
            ) : null}
            <Field
              label="Status"
              htmlFor="prd-status"
              hint="Inactive products stay in history but cannot be received, picked or transferred."
            >
              <Select
                id="prd-status"
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
                options={[...PRODUCT_STATUS_FORM]}
              />
            </Field>
            <FormGridFull>
              <Field label="Name" htmlFor="prd-name" required>
                <Input
                  id="prd-name"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Description" htmlFor="prd-desc">
                <Textarea
                  id="prd-desc"
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                  rows={3}
                />
              </Field>
            </FormGridFull>
            <Field
              label="Category"
              htmlFor="prd-cat"
              hint={
                categories.length === 0 ? (
                  <>
                    Optional.{' '}
                    <Link to="/product-catalog" className="underline">
                      Add categories
                    </Link>
                  </>
                ) : undefined
              }
            >
              <Select
                id="prd-cat"
                value={form.categoryId}
                onChange={(e) => setField('categoryId', e.target.value)}
                options={categoryOptions}
              />
            </Field>
            <Field label="Unit of measure" htmlFor="prd-uom" required>
              <Select
                id="prd-uom"
                value={form.unitOfMeasureId}
                onChange={(e) => setField('unitOfMeasureId', e.target.value)}
                options={unitOptions}
                required
              />
            </Field>
            {isEdit ? (
              <>
                <Field
                  label="Internal ref"
                  htmlFor="prd-iref"
                  hint="Optional internal code, separate from SKU"
                >
                  <Input
                    id="prd-iref"
                    value={form.internalRef}
                    onChange={(e) => setField('internalRef', e.target.value)}
                  />
                </Field>
                <Field
                  label="QR payload"
                  htmlFor="prd-qr"
                  hint="Defaults to barcode/SKU when blank"
                >
                  <Input
                    id="prd-qr"
                    value={form.qrPayload}
                    onChange={(e) => setField('qrPayload', e.target.value)}
                  />
                </Field>
              </>
            ) : null}
            <Field label="Standard cost" htmlFor="prd-cost">
              <Input
                id="prd-cost"
                type="number"
                min={0}
                step="0.0001"
                value={form.standardCost}
                onChange={(e) => setField('standardCost', e.target.value)}
              />
            </Field>
            <Field label="Currency" htmlFor="prd-ccy">
              <Input
                id="prd-ccy"
                maxLength={3}
                value={form.currency}
                onChange={(e) => setField('currency', e.target.value.toUpperCase())}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Traceability">
          <FormGrid>
            <Field
              label="Tracking mode"
              htmlFor="prd-tracking"
              hint="Lot/batch or serial tracking for inventory documents."
            >
              <Select
                id="prd-tracking"
                value={form.trackingMode}
                onChange={(e) => setField('trackingMode', e.target.value)}
                options={[...TRACKING_MODE_OPTIONS]}
              />
            </Field>
            <Field
              label="Shelf life (days)"
              htmlFor="prd-shelf"
              hint="Used for expiry alerts on lot-tracked items."
            >
              <Input
                id="prd-shelf"
                type="number"
                min={0}
                step={1}
                value={form.shelfLifeDays}
                onChange={(e) => setField('shelfLifeDays', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Stock limits">
          <FormGrid>
            <Field label="Minimum stock" htmlFor="prd-min">
              <Input
                id="prd-min"
                type="number"
                min={0}
                step="0.001"
                value={form.minStock}
                onChange={(e) => setField('minStock', e.target.value)}
              />
            </Field>
            <Field label="Maximum stock" htmlFor="prd-max">
              <Input
                id="prd-max"
                type="number"
                min={0}
                step="0.001"
                value={form.maxStock}
                onChange={(e) => setField('maxStock', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Weight & dimensions">
          <FormGrid>
            <Field label="Weight (kg)" htmlFor="prd-weight">
              <Input
                id="prd-weight"
                type="number"
                min={0}
                step="0.001"
                value={form.weightKg}
                onChange={(e) => setField('weightKg', e.target.value)}
              />
            </Field>
            <Field label="Length (cm)" htmlFor="prd-len">
              <Input
                id="prd-len"
                type="number"
                min={0}
                step="0.001"
                value={form.lengthCm}
                onChange={(e) => setField('lengthCm', e.target.value)}
              />
            </Field>
            <Field label="Width (cm)" htmlFor="prd-wid">
              <Input
                id="prd-wid"
                type="number"
                min={0}
                step="0.001"
                value={form.widthCm}
                onChange={(e) => setField('widthCm', e.target.value)}
              />
            </Field>
            <Field label="Height (cm)" htmlFor="prd-hei">
              <Input
                id="prd-hei"
                type="number"
                min={0}
                step="0.001"
                value={form.heightCm}
                onChange={(e) => setField('heightCm', e.target.value)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Storage & notes">
          <FormGrid>
            <FormGridFull>
              <Field
                label="Storage requirements"
                htmlFor="prd-storage"
                hint="Select all that apply for putaway and location rules."
              >
                <div
                  id="prd-storage"
                  className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
                  role="group"
                  aria-label="Storage requirements"
                >
                  {STORAGE_REQUIREMENT_OPTIONS.map((opt) => (
                    <Checkbox
                      key={opt.value}
                      id={`storage-${opt.value}`}
                      checked={form.storageCodes.includes(opt.value)}
                      onChange={() => toggleStorage(opt.value)}
                    >
                      {opt.label}
                    </Checkbox>
                  ))}
                </div>
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Notes" htmlFor="prd-notes">
                <Textarea
                  id="prd-notes"
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  rows={2}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <FormActions>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Create product'}
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
