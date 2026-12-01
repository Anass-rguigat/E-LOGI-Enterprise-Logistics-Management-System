import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader, useToast } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { expectedArrivalsApi, type ExpectedArrival } from './reception.api'
import { ReceptionPermissions } from './reception.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function ExpectedArrivalDetailPage() {
  const { arrivalId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const [arrival, setArrival] = useState<ExpectedArrival | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!arrivalId) return
    setLoading(true)
    setError(null)
    try {
      setArrival(await expectedArrivalsApi.get(arrivalId))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load expected arrival'))
    } finally {
      setLoading(false)
    }
  }, [arrivalId, auth])

  useEffect(() => {
    void load()
  }, [load])

  async function cancel() {
    if (!arrivalId) return
    setBusy(true)
    try {
      setArrival(await expectedArrivalsApi.cancel(arrivalId))
      toast.success('Expected arrival cancelled')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Cancel failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !arrival) {
    return (
      <ErrorState title="Expected arrival unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/expected-arrivals" label="Expected arrivals" />
      <PageHeader title={arrival.number} subtitle={`${arrival.sourceType} · ${arrival.externalRef || '—'}`}>
        <StatusBadge status={arrival.status} />
        <Can permission={ReceptionPermissions.CREATE}>
          <Link
            to={`/receptions/new?expectedArrivalId=${arrival.id}&warehouseId=${arrival.warehouseId}`}
          >
            <Button type="button">Create reception</Button>
          </Link>
        </Can>
        {arrival.status !== 'CANCELLED' && arrival.status !== 'CLOSED' ? (
          <Can permission={ReceptionPermissions.CANCEL}>
            <Button type="button" variant="secondary" loading={busy} onClick={() => void cancel()}>
              Cancel
            </Button>
          </Can>
        ) : null}
      </PageHeader>

      <SectionCard title="Planning">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Carrier / BOL</dt>
            <dd>{arrival.carrierRef || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Dock hint</dt>
            <dd>{arrival.dockHint || '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-wrap">{arrival.notes || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Lines">
        <ul className="grid gap-2">
          {arrival.lines.map((line) => (
            <li key={line.id} className="rounded-md border border-border px-3 py-2 text-sm">
              Product {line.productId.slice(0, 8)}… — expected {line.qtyExpected}, received{' '}
              {line.qtyReceived}
              {line.lotHint ? ` · lot hint ${line.lotHint}` : ''}
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  )
}
