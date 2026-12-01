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
  Textarea,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { locationApi } from '../warehouse/location.api'
import { productsApi } from '../product/product.api'
import {
  productScanApi,
  receptionsApi,
  type Reception,
  type StockMovement,
} from './reception.api'
import { ReceptionPermissions } from './reception.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function ReceptionDetailPage() {
  const { receptionId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [reception, setReception] = useState<Reception | null>(null)
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<StorageLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [scan, setScan] = useState('')
  const [productId, setProductId] = useState('')
  const [locationId, setLocationId] = useState('')
  const [qtyReceived, setQtyReceived] = useState('0')
  const [qtyRejected, setQtyRejected] = useState('0')
  const [qtyDamaged, setQtyDamaged] = useState('0')
  const [lotCode, setLotCode] = useState('')
  const [expiresOn, setExpiresOn] = useState('')
  const [serialCodes, setSerialCodes] = useState('')
  const [docUrl, setDocUrl] = useState('')
  const [docLabel, setDocLabel] = useState('BOL')

  const load = useCallback(async () => {
    if (!receptionId) return
    setLoading(true)
    setError(null)
    try {
      const r = await receptionsApi.get(receptionId)
      setReception(r)
      const [pr, locs, mov] = await Promise.all([
        productsApi.list({ size: 100, status: 'ACTIVE' }),
        locationApi.listLocationsByWarehouse(r.warehouseId),
        r.status === 'POSTED' || r.status === 'CANCELLED'
          ? receptionsApi.movements(receptionId)
          : Promise.resolve([] as StockMovement[]),
      ])
      setProducts(pr.content)
      setLocations(locs)
      setMovements(mov)
      if (!locationId) {
        const staging = locs.find((l) => l.status === 'ACTIVE')
        if (staging) setLocationId(staging.id)
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load reception'))
    } finally {
      setLoading(false)
    }
  }, [auth, locationId, receptionId])

  useEffect(() => {
    void load()
  }, [load])

  const productOptions = useMemo(
    () => [
      { value: '', label: 'Select product' },
      ...products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` })),
    ],
    [products],
  )
  const locOptions = useMemo(
    () => [
      { value: '', label: 'Select location' },
      ...locations.map((l) => ({
        value: l.id,
        label: `${l.fullCode} (${l.locationType}/${l.status})`,
      })),
    ],
    [locations],
  )

  async function run(action: () => Promise<Reception>, ok: string) {
    setBusy(true)
    try {
      const next = await action()
      setReception(next)
      toast.success(ok)
      if (next.status === 'POSTED' || next.status === 'CANCELLED') {
        setMovements(await receptionsApi.movements(next.id))
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  async function onScan() {
    if (!scan.trim()) return
    try {
      const product = await productScanApi.byBarcode(scan.trim())
      setProductId(product.id)
      toast.success(`Scanned ${product.sku}`)
      setScan('')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Scan failed'))
    }
  }

  async function addLine(event: FormEvent) {
    event.preventDefault()
    if (!receptionId || !productId || !locationId) {
      toast.danger('Product and location are required')
      return
    }
    setBusy(true)
    try {
      const next = await receptionsApi.upsertLine(receptionId, {
        productId,
        locationId,
        qtyReceived: Number(qtyReceived) || 0,
        qtyRejected: Number(qtyRejected) || 0,
        qtyDamaged: Number(qtyDamaged) || 0,
        lotCode: lotCode || undefined,
        expiresOn: expiresOn || undefined,
        serialCodes: serialCodes || undefined,
      })
      setReception(next)
      toast.success('Line saved')
      setQtyReceived('0')
      setQtyRejected('0')
      setQtyDamaged('0')
      setLotCode('')
      setSerialCodes('')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Save line failed'))
    } finally {
      setBusy(false)
    }
  }

  async function addDocument(event: FormEvent) {
    event.preventDefault()
    if (!receptionId || !docUrl.trim()) {
      toast.danger('URL or notes required')
      return
    }
    setBusy(true)
    try {
      setReception(
        await receptionsApi.addDocument(receptionId, {
          label: docLabel || 'Document',
          externalUrl: docUrl.trim(),
        }),
      )
      toast.success('Document attached')
      setDocUrl('')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Attach failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !reception) {
    return (
      <ErrorState title="Reception unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const isDraft = reception.status === 'DRAFT'

  return (
    <div className="grid gap-6">
      <BackNav to="/receptions" label="Receptions" />
      <PageHeader title={reception.number} subtitle={`${reception.sourceType} · ${reception.externalRef || '—'}`}>
        <StatusBadge status={reception.status} />
        {reception.status === 'DRAFT' ? (
          <Can permission={ReceptionPermissions.VALIDATE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => receptionsApi.validate(reception.id), 'Validated')}
            >
              Validate
            </Button>
          </Can>
        ) : null}
        {reception.status === 'VALIDATED' ? (
          <Can permission={ReceptionPermissions.APPROVE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => receptionsApi.approve(reception.id), 'Approved')}
            >
              Approve
            </Button>
          </Can>
        ) : null}
        {reception.status === 'APPROVED' ? (
          <Can permission={ReceptionPermissions.POST}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => receptionsApi.post(reception.id), 'Posted to stock')}
            >
              Post stock
            </Button>
          </Can>
        ) : null}
        {reception.status !== 'CANCELLED' ? (
          <Can permission={ReceptionPermissions.CANCEL}>
            <Button
              type="button"
              variant="secondary"
              loading={busy}
              onClick={() =>
                void run(() => receptionsApi.cancel(reception.id, 'Cancelled from UI'), 'Cancelled')
              }
            >
              Cancel
            </Button>
          </Can>
        ) : null}
      </PageHeader>

      <SectionCard title="References">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Carrier / BOL</dt>
            <dd>{reception.carrierRef || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Expected arrival</dt>
            <dd>{reception.expectedArrivalId?.slice(0, 8) || '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-wrap">{reception.notes || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      {isDraft ? (
        <SectionCard title="Add / update line">
          <form onSubmit={addLine} className="grid gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field label="Barcode scan" htmlFor="rcp-scan" hint="SKU, barcode, QR or internal ref">
                <Input
                  id="rcp-scan"
                  value={scan}
                  onChange={(e) => setScan(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void onScan()
                    }
                  }}
                />
              </Field>
              <Button type="button" variant="secondary" onClick={() => void onScan()}>
                Lookup
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Product" htmlFor="rcp-prd" required>
                <Select
                  id="rcp-prd"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  options={productOptions}
                  required
                />
              </Field>
              <Field label="Location" htmlFor="rcp-loc" required>
                <Select
                  id="rcp-loc"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  options={locOptions}
                  required
                />
              </Field>
              <Field label="Qty received" htmlFor="rcp-recv">
                <Input
                  id="rcp-recv"
                  type="number"
                  min={0}
                  step="0.001"
                  value={qtyReceived}
                  onChange={(e) => setQtyReceived(e.target.value)}
                />
              </Field>
              <Field label="Qty rejected" htmlFor="rcp-rej">
                <Input
                  id="rcp-rej"
                  type="number"
                  min={0}
                  step="0.001"
                  value={qtyRejected}
                  onChange={(e) => setQtyRejected(e.target.value)}
                />
              </Field>
              <Field label="Qty damaged" htmlFor="rcp-dmg">
                <Input
                  id="rcp-dmg"
                  type="number"
                  min={0}
                  step="0.001"
                  value={qtyDamaged}
                  onChange={(e) => setQtyDamaged(e.target.value)}
                />
              </Field>
              <Field label="Lot code" htmlFor="rcp-lot">
                <Input id="rcp-lot" value={lotCode} onChange={(e) => setLotCode(e.target.value)} />
              </Field>
              <Field label="Expires on" htmlFor="rcp-exp">
                <Input
                  id="rcp-exp"
                  type="date"
                  value={expiresOn}
                  onChange={(e) => setExpiresOn(e.target.value)}
                />
              </Field>
              <Field label="Serials" htmlFor="rcp-ser" hint="Comma or newline separated">
                <Textarea
                  id="rcp-ser"
                  rows={2}
                  value={serialCodes}
                  onChange={(e) => setSerialCodes(e.target.value)}
                />
              </Field>
            </div>
            <Button type="submit" loading={busy}>
              Save line
            </Button>
          </form>
        </SectionCard>
      ) : null}

      <SectionCard title="Lines">
        <ul className="grid gap-2">
          {reception.lines.length === 0 ? (
            <li className="text-sm text-muted-foreground">No lines yet.</li>
          ) : (
            reception.lines.map((line) => (
              <li key={line.id} className="rounded-md border border-border px-3 py-2 text-sm">
                #{line.lineNo} product {line.productId.slice(0, 8)}… — recv {line.qtyReceived}, rej{' '}
                {line.qtyRejected}, dmg {line.qtyDamaged}
                {line.qtyExpected != null ? ` · expected ${line.qtyExpected}` : ''}
                {line.lotCode ? ` · lot ${line.lotCode}` : ''}
                {line.discrepancyType && line.discrepancyType !== 'NONE' ? (
                  <StatusBadge status={line.discrepancyType} />
                ) : null}
              </li>
            ))
          )}
        </ul>
      </SectionCard>

      {reception.discrepancies.length > 0 ? (
        <SectionCard title="Discrepancies">
          <ul className="grid gap-2">
            {reception.discrepancies.map((d) => (
              <li key={d.id} className="text-sm">
                <StatusBadge status={d.discrepancyType} /> {d.message}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      <SectionCard title="Documents">
        {isDraft || reception.status === 'VALIDATED' || reception.status === 'APPROVED' ? (
          <form onSubmit={addDocument} className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field label="Label" htmlFor="doc-label">
              <Input id="doc-label" value={docLabel} onChange={(e) => setDocLabel(e.target.value)} />
            </Field>
            <Field label="URL / ref" htmlFor="doc-url">
              <Input id="doc-url" value={docUrl} onChange={(e) => setDocUrl(e.target.value)} />
            </Field>
            <Button type="submit" loading={busy}>
              Attach
            </Button>
          </form>
        ) : null}
        <ul className="grid gap-2">
          {reception.documents.length === 0 ? (
            <li className="text-sm text-muted-foreground">No documents.</li>
          ) : (
            reception.documents.map((d) => (
              <li key={d.id} className="text-sm">
                {d.label || 'Document'}: {d.externalUrl || d.notes || '—'}
              </li>
            ))
          )}
        </ul>
      </SectionCard>

      {movements.length > 0 ? (
        <SectionCard title="Stock movements">
          <ul className="grid gap-2">
            {movements.map((m) => (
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
