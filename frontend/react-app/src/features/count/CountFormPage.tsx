import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Product, StorageLocation, Warehouse } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { locationApi } from '../warehouse/location.api'
import { productsApi } from '../product/product.api'
import {
  inventoryCountsApi,
  type InventoryCountMode,
  type InventoryCountScope,
} from './count.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'
import { cn } from '@/lib/utils'

export function CountFormPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [warehouseId, setWarehouseId] = useState('')
  const [countScope, setCountScope] = useState<InventoryCountScope>('PARTIAL')
  const [countMode, setCountMode] = useState<InventoryCountMode>('MIXED')
  const [blindCount, setBlindCount] = useState(false)
  const [notes, setNotes] = useState('')
  const [autoGenerate, setAutoGenerate] = useState(true)
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([])
  const [productFilter, setProductFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, pr] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        productsApi.list({ size: 200, status: 'ACTIVE' }),
      ])
      const active = wh.content.filter((w) => w.status === 'ACTIVE')
      setWarehouses(active)
      setProducts(pr.content)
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
    if (!warehouseId) {
      setLocations([])
      return
    }
    void locationApi
      .listLocationsByWarehouse(warehouseId)
      .then((locs) => setLocations(locs.filter((l) => l.status === 'ACTIVE')))
      .catch((err) => setFormError(auth.problemMessage(err, 'Failed to load locations')))
  }, [auth, warehouseId])

  useEffect(() => {
    setSelectedLocationIds([])
  }, [warehouseId])

  const filteredProducts = useMemo(() => {
    const q = productFilter.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q),
    )
  }, [productFilter, products])

  const filteredLocations = useMemo(() => {
    const q = locationFilter.trim().toLowerCase()
    if (!q) return locations
    return locations.filter(
      (l) =>
        l.fullCode.toLowerCase().includes(q) ||
        (l.name || '').toLowerCase().includes(q) ||
        (l.locationType || '').toLowerCase().includes(q),
    )
  }, [locationFilter, locations])

  function toggleId(list: string[], id: string, setter: (next: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!warehouseId) {
      setFormError('Warehouse is required')
      return
    }
    if (
      autoGenerate &&
      countScope !== 'FULL' &&
      selectedProductIds.length === 0 &&
      selectedLocationIds.length === 0
    ) {
      setFormError('Select at least one product or location, or choose FULL scope')
      return
    }
    setSaving(true)
    try {
      const created = await inventoryCountsApi.create({
        warehouseId,
        countScope,
        countMode,
        blindCount,
        notes: notes || undefined,
      })
      if (autoGenerate) {
        if (countScope === 'FULL' || selectedProductIds.length || selectedLocationIds.length) {
          await inventoryCountsApi.generateLines(created.id, {
            productIds: selectedProductIds.length ? selectedProductIds : undefined,
            locationIds: selectedLocationIds.length ? selectedLocationIds : undefined,
          })
        }
      }
      toast.success('Count created')
      void navigate(`/inventory-counts/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Count form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <FormPage onSubmit={submit}>
      <BackNav to="/inventory-counts" label="Counts" />
      <PageHeader title="New inventory count" subtitle="Choose scope, mode and what to count — pick products and locations from the lists." />
      <FormSection title="Count setup">
          <FormGrid>
            <Field label="Warehouse" htmlFor="cnt-wh" required>
              <Select
                id="cnt-wh"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                required
              />
            </Field>
            <Field label="Scope" htmlFor="cnt-scope" required>
              <Select
                id="cnt-scope"
                value={countScope}
                onChange={(e) => setCountScope(e.target.value as InventoryCountScope)}
                options={[
                  { value: 'FULL', label: 'Full warehouse' },
                  { value: 'PARTIAL', label: 'Partial' },
                  { value: 'CYCLE', label: 'Cycle count' },
                ]}
              />
            </Field>
            <Field label="Mode" htmlFor="cnt-mode" required>
              <Select
                id="cnt-mode"
                value={countMode}
                onChange={(e) => setCountMode(e.target.value as InventoryCountMode)}
                options={[
                  { value: 'BY_LOCATION', label: 'By location' },
                  { value: 'BY_PRODUCT', label: 'By product' },
                  { value: 'MIXED', label: 'Mixed' },
                ]}
              />
            </Field>
            <Field label="Blind count" htmlFor="cnt-blind">
              <label className="flex h-9 items-center gap-2 text-sm">
                <input
                  id="cnt-blind"
                  type="checkbox"
                  checked={blindCount}
                  onChange={(e) => setBlindCount(e.target.checked)}
                />
                Hide system qty from counters until validated
              </label>
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="cnt-notes">
                <Textarea
                  id="cnt-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={autoGenerate}
                  onChange={(e) => setAutoGenerate(e.target.checked)}
                />
                Generate lines from stock balances after create
              </label>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {autoGenerate && countScope !== 'FULL' ? (
          <FormSection title="What to count">
            <FormGrid>
              <FormGridFull>
                <Field
                  label={`Products (${selectedProductIds.length} selected)`}
                  htmlFor="cnt-prd-filter"
                  hint="Search and tick products to include"
                >
                  <input
                    id="cnt-prd-filter"
                    className="mb-2 flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                    placeholder="Search SKU, name or barcode…"
                    value={productFilter}
                    onChange={(e) => setProductFilter(e.target.value)}
                  />
                  <div className="max-h-48 overflow-y-auto rounded-md border border-border">
                    {filteredProducts.length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground">No products match.</p>
                    ) : (
                      filteredProducts.map((p) => (
                        <label
                          key={p.id}
                          className={cn(
                            'flex cursor-pointer items-center gap-2 border-b border-border/60 px-3 py-2 text-sm last:border-0 hover:bg-muted/40',
                            selectedProductIds.includes(p.id) && 'bg-muted/50',
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={selectedProductIds.includes(p.id)}
                            onChange={() =>
                              toggleId(selectedProductIds, p.id, setSelectedProductIds)
                            }
                          />
                          <span className="font-mono text-xs">{p.sku}</span>
                          <span className="truncate">{p.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </Field>
              </FormGridFull>
              <FormGridFull>
                <Field
                  label={`Locations (${selectedLocationIds.length} selected)`}
                  htmlFor="cnt-loc-filter"
                  hint="Search and tick bins / locations to include"
                >
                  <input
                    id="cnt-loc-filter"
                    className="mb-2 flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                    placeholder="Search location code…"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                  />
                  <div className="max-h-48 overflow-y-auto rounded-md border border-border">
                    {filteredLocations.length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground">No locations match.</p>
                    ) : (
                      filteredLocations.map((l) => (
                        <label
                          key={l.id}
                          className={cn(
                            'flex cursor-pointer items-center gap-2 border-b border-border/60 px-3 py-2 text-sm last:border-0 hover:bg-muted/40',
                            selectedLocationIds.includes(l.id) && 'bg-muted/50',
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={selectedLocationIds.includes(l.id)}
                            onChange={() =>
                              toggleId(selectedLocationIds, l.id, setSelectedLocationIds)
                            }
                          />
                          <span className="font-mono text-xs">{l.fullCode}</span>
                          <span className="truncate text-muted-foreground">
                            {l.locationType}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>
        ) : null}

      {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
      <FormActions>
        <Button type="submit" loading={saving}>
          Create count
        </Button>
      </FormActions>
    </FormPage>
  )
}
