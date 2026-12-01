import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Product, StorageLocation, Warehouse } from '../../core/api/page.types'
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
import { productsApi } from '../product/product.api'
import { inventoryApi } from './inventory.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

type Mode = 'receive' | 'move' | 'adjust'

export function InventoryOpsPage() {
  const location = useLocation()
  const mode: Mode = location.pathname.includes('/move')
    ? 'move'
    : location.pathname.includes('/adjust')
      ? 'adjust'
      : 'receive'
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
  const [productId, setProductId] = useState('')
  const [locationId, setLocationId] = useState('')
  const [fromLocationId, setFromLocationId] = useState('')
  const [toLocationId, setToLocationId] = useState('')
  const [lotCode, setLotCode] = useState('')
  const [lotId, setLotId] = useState('')
  const [qty, setQty] = useState('1')
  const [qtyDelta, setQtyDelta] = useState('1')
  const [manufacturedOn, setManufacturedOn] = useState('')
  const [expiresOn, setExpiresOn] = useState('')
  const [serialCodes, setSerialCodes] = useState('')
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId],
  )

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
      if (wh.content[0] && !warehouseId) {
        setWarehouseId(wh.content.find((w) => w.status === 'ACTIVE')?.id || '')
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load inventory form'))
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
      .then(setLocations)
      .catch((err) => setFormError(auth.problemMessage(err, 'Failed to load locations')))
  }, [auth, warehouseId])

  const locationOptions = useMemo(
    () => [
      { value: '', label: 'Select location' },
      ...locations.map((l) => ({
        value: l.id,
        label: `${l.fullCode} (${l.locationType}/${l.status})`,
      })),
    ],
    [locations],
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!warehouseId || !productId) {
      setFormError('Warehouse and product are required')
      return
    }
    setSaving(true)
    try {
      if (mode === 'receive') {
        if (!locationId) {
          setFormError('Location is required')
          setSaving(false)
          return
        }
        const serialList = serialCodes
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter(Boolean)
        await inventoryApi.receive({
          warehouseId,
          locationId,
          productId,
          qty: Number(qty),
          lotCode: lotCode || undefined,
          manufacturedOn: manufacturedOn || undefined,
          expiresOn: expiresOn || undefined,
          serialCodes: serialList.length ? serialList : undefined,
          reason: reason || undefined,
          reference: reference || undefined,
        })
        toast.success('Stock received')
      } else if (mode === 'move') {
        if (!fromLocationId || !toLocationId) {
          setFormError('From and to locations are required')
          setSaving(false)
          return
        }
        await inventoryApi.move({
          warehouseId,
          fromLocationId,
          toLocationId,
          productId,
          lotId: lotId || undefined,
          qty: Number(qty),
          reason: reason || undefined,
          reference: reference || undefined,
        })
        toast.success('Stock moved')
      } else {
        if (!locationId) {
          setFormError('Location is required')
          setSaving(false)
          return
        }
        if (!reason.trim()) {
          setFormError('Reason is required for adjustments')
          setSaving(false)
          return
        }
        await inventoryApi.adjust({
          warehouseId,
          locationId,
          productId,
          lotId: lotId || undefined,
          qtyDelta: Number(qtyDelta),
          reason: reason.trim(),
          reference: reference || undefined,
        })
        toast.success('Stock adjusted')
      }
      void navigate('/inventory/balances')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Operation failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Inventory operation unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const titles: Record<Mode, string> = {
    receive: 'Receive stock',
    move: 'Move stock',
    adjust: 'Adjust stock',
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/inventory/balances" label="Balances" />
      <PageHeader title={titles[mode]} subtitle="Own-org warehouse stock operations." />

      <FormPage onSubmit={submit}>
        <FormSection title="Target">
          <FormGrid>
            <Field label="Warehouse" htmlFor="inv-wh" required>
              <Select
                id="inv-wh"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                options={[
                  { value: '', label: 'Select warehouse' },
                  ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
                ]}
                required
              />
            </Field>
            <Field label="Product" htmlFor="inv-prd" required>
              <Select
                id="inv-prd"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                options={[
                  { value: '', label: 'Select product' },
                  ...products.map((p) => ({
                    value: p.id,
                    label: `${p.sku} — ${p.name} (${p.trackingMode})`,
                  })),
                ]}
                required
              />
            </Field>

            {mode !== 'move' ? (
              <Field label="Location" htmlFor="inv-loc" required>
                <Select
                  id="inv-loc"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  options={locationOptions}
                  required
                />
              </Field>
            ) : (
              <>
                <Field label="From location" htmlFor="inv-from" required>
                  <Select
                    id="inv-from"
                    value={fromLocationId}
                    onChange={(e) => setFromLocationId(e.target.value)}
                    options={locationOptions}
                    required
                  />
                </Field>
                <Field label="To location" htmlFor="inv-to" required>
                  <Select
                    id="inv-to"
                    value={toLocationId}
                    onChange={(e) => setToLocationId(e.target.value)}
                    options={locationOptions}
                    required
                  />
                </Field>
              </>
            )}

            {mode === 'adjust' ? (
              <Field label="Qty delta (+/−)" htmlFor="inv-delta" required>
                <Input
                  id="inv-delta"
                  type="number"
                  step="0.001"
                  value={qtyDelta}
                  onChange={(e) => setQtyDelta(e.target.value)}
                  required
                />
              </Field>
            ) : (
              <Field label="Quantity" htmlFor="inv-qty" required>
                <Input
                  id="inv-qty"
                  type="number"
                  min={0}
                  step="0.001"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  required
                />
              </Field>
            )}
          </FormGrid>
        </FormSection>

        {selectedProduct?.trackingMode === 'LOT' && mode === 'receive' ? (
          <FormSection title="Lot">
            <FormGrid>
              <Field label="Lot code" htmlFor="inv-lot" required>
                <Input
                  id="inv-lot"
                  value={lotCode}
                  onChange={(e) => setLotCode(e.target.value)}
                  required
                />
              </Field>
              <Field label="Manufactured on" htmlFor="inv-mfg">
                <Input
                  id="inv-mfg"
                  type="date"
                  value={manufacturedOn}
                  onChange={(e) => setManufacturedOn(e.target.value)}
                />
              </Field>
              <Field label="Expires on" htmlFor="inv-exp">
                <Input
                  id="inv-exp"
                  type="date"
                  value={expiresOn}
                  onChange={(e) => setExpiresOn(e.target.value)}
                />
              </Field>
            </FormGrid>
          </FormSection>
        ) : null}

        {selectedProduct?.trackingMode === 'LOT' && mode !== 'receive' ? (
          <FormSection title="Lot">
            <FormGrid>
              <Field label="Lot id" htmlFor="inv-lot-id" hint="UUID of existing lot">
                <Input id="inv-lot-id" value={lotId} onChange={(e) => setLotId(e.target.value)} />
              </Field>
            </FormGrid>
          </FormSection>
        ) : null}

        {selectedProduct?.trackingMode === 'SERIAL' && mode === 'receive' ? (
          <FormSection title="Serials">
            <FormGrid>
              <FormGridFull>
                <Field
                  label="Serial codes"
                  htmlFor="inv-serials"
                  hint="One per line or comma-separated. Count must equal qty."
                >
                  <Textarea
                    id="inv-serials"
                    rows={4}
                    value={serialCodes}
                    onChange={(e) => setSerialCodes(e.target.value)}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>
        ) : null}

        <FormSection title="Notes">
          <FormGrid>
            <Field label="Reference" htmlFor="inv-ref">
              <Input id="inv-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
            <FormGridFull>
              <Field label="Reason" htmlFor="inv-reason" required={mode === 'adjust'}>
                <Textarea
                  id="inv-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
        <FormActions>
          <Button type="submit" loading={saving}>
            {titles[mode]}
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
