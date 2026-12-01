import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Product, StorageLocation } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { locationApi } from '../warehouse/location.api'
import { productsApi } from '../product/product.api'
import { inventoryApi } from '../inventory/inventory.api'
import {
  warehouseMovementsApi,
  type LedgerMovement,
  type WarehouseMovement,
} from './movement.api'
import { MovementPermissions } from './movement.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function MovementDetailPage() {
  const { movementId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [doc, setDoc] = useState<WarehouseMovement | null>(null)
  const [ledger, setLedger] = useState<LedgerMovement[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [fromLocs, setFromLocs] = useState<StorageLocation[]>([])
  const [toLocs, setToLocs] = useState<StorageLocation[]>([])
  const [lots, setLots] = useState<{ id: string; lotCode: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [productId, setProductId] = useState('')
  const [lotId, setLotId] = useState('')
  const [fromLocationId, setFromLocationId] = useState('')
  const [toLocationId, setToLocationId] = useState('')
  const [qty, setQty] = useState('1')

  const load = useCallback(async () => {
    if (!movementId) return
    setLoading(true)
    setError(null)
    try {
      const m = await warehouseMovementsApi.get(movementId)
      setDoc(m)
      const [pr, fromLocations, toLocations, led] = await Promise.all([
        productsApi.list({ size: 100, status: 'ACTIVE' }),
        locationApi.listLocationsByWarehouse(m.fromWarehouseId),
        locationApi.listLocationsByWarehouse(m.toWarehouseId),
        m.status === 'POSTED' || m.status === 'CANCELLED'
          ? warehouseMovementsApi.ledger(movementId)
          : Promise.resolve([] as LedgerMovement[]),
      ])
      setProducts(pr.content)
      setFromLocs(fromLocations)
      setToLocs(toLocations)
      setLedger(led)
      if (!fromLocationId) {
        const loc = fromLocations.find((l) => l.status === 'ACTIVE')
        if (loc) setFromLocationId(loc.id)
      }
      if (!toLocationId) {
        const loc = toLocations.find((l) => l.status === 'ACTIVE')
        if (loc) setToLocationId(loc.id)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load movement'))
    } finally {
      setLoading(false)
    }
  }, [auth, fromLocationId, movementId, toLocationId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!productId) {
      setLots([])
      return
    }
    void inventoryApi
      .lots({ productId })
      .then((rows) => setLots(rows.map((l) => ({ id: l.id, lotCode: l.lotCode }))))
      .catch(() => setLots([]))
  }, [productId])

  const productOptions = useMemo(
    () => [
      { value: '', label: 'Select product' },
      ...products.map((p) => ({
        value: p.id,
        label: `${p.sku} — ${p.name} (${p.trackingMode})`,
      })),
    ],
    [products],
  )
  const fromOptions = useMemo(
    () => [
      { value: '', label: 'From location' },
      ...fromLocs.map((l) => ({ value: l.id, label: `${l.fullCode} (${l.locationType})` })),
    ],
    [fromLocs],
  )
  const toOptions = useMemo(
    () => [
      { value: '', label: 'To location' },
      ...toLocs.map((l) => ({ value: l.id, label: `${l.fullCode} (${l.locationType})` })),
    ],
    [toLocs],
  )
  const lotOptions = useMemo(
    () => [
      { value: '', label: 'Lot (if required)' },
      ...lots.map((l) => ({ value: l.id, label: l.lotCode })),
    ],
    [lots],
  )

  async function run(action: () => Promise<WarehouseMovement>, ok: string) {
    setBusy(true)
    try {
      const next = await action()
      setDoc(next)
      toast.success(ok)
      if (next.status === 'POSTED' || next.status === 'CANCELLED') {
        setLedger(await warehouseMovementsApi.ledger(next.id))
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  async function addLine(event: FormEvent) {
    event.preventDefault()
    if (!movementId || !productId || !fromLocationId || !toLocationId) {
      toast.danger('Product and locations are required')
      return
    }
    setBusy(true)
    try {
      const next = await warehouseMovementsApi.upsertLine(movementId, {
        productId,
        lotId: lotId || undefined,
        fromLocationId,
        toLocationId,
        qty: Number(qty),
      })
      setDoc(next)
      toast.success('Line saved')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Save line failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !doc) {
    return (
      <ErrorState title="Movement unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const isDraft = doc.status === 'DRAFT'

  return (
    <div className="grid gap-6">
      <BackNav to="/warehouse-movements" label="Movements" />
      <PageHeader title={doc.number} subtitle={`${doc.movementType} · ${doc.reason}`}>
        <StatusBadge status={doc.status} />
        {doc.status === 'DRAFT' ? (
          <Can permission={MovementPermissions.VALIDATE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => warehouseMovementsApi.validate(doc.id), 'Validated')}
            >
              Validate
            </Button>
          </Can>
        ) : null}
        {doc.status === 'VALIDATED' ? (
          <Can permission={MovementPermissions.APPROVE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => warehouseMovementsApi.approve(doc.id), 'Approved')}
            >
              Approve
            </Button>
          </Can>
        ) : null}
        {doc.status === 'APPROVED' ? (
          <Can permission={MovementPermissions.POST}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => warehouseMovementsApi.post(doc.id), 'Posted')}
            >
              Post
            </Button>
          </Can>
        ) : null}
        {doc.status !== 'CANCELLED' ? (
          <Can permission={MovementPermissions.CANCEL}>
            <Button
              type="button"
              variant="secondary"
              loading={busy}
              onClick={() =>
                void run(() => warehouseMovementsApi.cancel(doc.id, 'Cancelled from UI'), 'Cancelled')
              }
            >
              Cancel
            </Button>
          </Can>
        ) : null}
      </PageHeader>

      <SectionCard title="Header">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Reference</dt>
            <dd>{doc.reference || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">From → To warehouse</dt>
            <dd>
              {doc.fromWarehouseId.slice(0, 8)}… → {doc.toWarehouseId.slice(0, 8)}…
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-wrap">{doc.notes || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      {isDraft ? (
        <SectionCard title="Add line">
          <form onSubmit={addLine} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Product" htmlFor="mov-prd" required>
              <Select
                id="mov-prd"
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value)
                  setLotId('')
                }}
                options={productOptions}
                required
              />
            </Field>
            <Field label="Lot" htmlFor="mov-lot">
              <Select
                id="mov-lot"
                value={lotId}
                onChange={(e) => setLotId(e.target.value)}
                options={lotOptions}
              />
            </Field>
            <Field label="Qty" htmlFor="mov-qty" required>
              <Input
                id="mov-qty"
                type="number"
                min={0}
                step="0.001"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                required
              />
            </Field>
            <Field label="From location" htmlFor="mov-from" required>
              <Select
                id="mov-from"
                value={fromLocationId}
                onChange={(e) => setFromLocationId(e.target.value)}
                options={fromOptions}
                required
              />
            </Field>
            <Field label="To location" htmlFor="mov-to" required>
              <Select
                id="mov-to"
                value={toLocationId}
                onChange={(e) => setToLocationId(e.target.value)}
                options={toOptions}
                required
              />
            </Field>
            <div className="flex items-end">
              <Button type="submit" loading={busy}>
                Save line
              </Button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      <SectionCard title="Lines">
        <ul className="grid gap-2">
          {doc.lines.length === 0 ? (
            <li className="text-sm text-muted-foreground">No lines yet.</li>
          ) : (
            doc.lines.map((line) => (
              <li key={line.id} className="rounded-md border border-border px-3 py-2 text-sm">
                #{line.lineNo} product {line.productId.slice(0, 8)}… qty {line.qty} · from{' '}
                {line.fromLocationId.slice(0, 8)}… → {line.toLocationId.slice(0, 8)}…
                {line.lotId ? ` · lot ${line.lotId.slice(0, 8)}…` : ''}
              </li>
            ))
          )}
        </ul>
      </SectionCard>

      {ledger.length > 0 ? (
        <SectionCard title="Stock ledger">
          <ul className="grid gap-2">
            {ledger.map((m) => (
              <li key={m.id} className="text-sm">
                {m.movementType} qty {m.qty} · {m.reason || m.reference || '—'}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  )
}
