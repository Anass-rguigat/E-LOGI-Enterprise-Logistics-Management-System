import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MapPinned, Package } from 'lucide-react'
import { ErrorState, LoadingState } from '../../shared/ui'
import { Badge } from '@/components/ui/badge'
import { TrackingMap } from './TrackingMap'
import { tmsTrackingApi, type TmsPublicTrack } from './tms.api'

export function PublicTrackPage() {
  const { token } = useParams<{ token: string }>()
  const [data, setData] = useState<TmsPublicTrack | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      setData(await tmsTrackingApi.publicTrack(token))
    } catch {
      setError('Tracking link not found or expired')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
    const id = window.setInterval(() => void load(), 20000)
    return () => window.clearInterval(id)
  }, [load])

  if (loading) return <LoadingState label="Loading shipment…" />
  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <ErrorState message={error || 'Not found'} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white text-slate-900">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-5">
          <div className="flex size-10 items-center justify-center rounded-lg border bg-slate-50">
            <Package className="size-5 text-slate-600" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">E-LOGI</p>
            <h1 className="text-lg font-semibold tracking-tight">Shipment tracking</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-slate-500">{data.shipmentNumber}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                {data.originCity || 'Origin'} → {data.destCity || 'Destination'}
              </h2>
              {data.reference ? (
                <p className="mt-1 text-sm text-slate-500">Ref {data.reference}</p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{data.status.replaceAll('_', ' ')}</Badge>
              {data.delayed ? <Badge variant="warning">Delayed</Badge> : null}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Departure</p>
              <p className="mt-1 text-sm font-medium">
                {data.actualDeparture
                  ? new Date(data.actualDeparture).toLocaleString()
                  : data.scheduledDeparture
                    ? `Planned ${new Date(data.scheduledDeparture).toLocaleString()}`
                    : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Arrival / ETA</p>
              <p className="mt-1 text-sm font-medium">
                {data.actualArrival
                  ? new Date(data.actualArrival).toLocaleString()
                  : data.scheduledArrival
                    ? `ETA ${new Date(data.scheduledArrival).toLocaleString()}`
                    : data.etaMinutes != null
                      ? `~${data.etaMinutes} min`
                      : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Route</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
                <MapPinned className="size-3.5 text-slate-400" />
                {data.originCity || '—'} → {data.destCity || '—'}
              </p>
            </div>
          </div>
        </section>

        {data.lastPosition ? (
          <TrackingMap
            heightClassName="h-72"
            markers={[
              {
                id: 'live',
                lat: Number(data.lastPosition.lat),
                lng: Number(data.lastPosition.lng),
                label: 'Last known position',
              },
            ]}
          />
        ) : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold">Timeline</h3>
          <div className="mt-4 space-y-3">
            {data.events.length === 0 ? (
              <p className="text-sm text-slate-500">No public events yet</p>
            ) : (
              data.events
                .slice()
                .reverse()
                .map((e, i) => (
                  <div key={`${e.at}-${i}`} className="flex gap-3 border-b border-slate-100 pb-3 last:border-0">
                    <div className="mt-1 size-2 shrink-0 rounded-full bg-teal-600" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{e.message || e.type}</p>
                      <p className="text-xs text-slate-500">{new Date(e.at).toLocaleString()}</p>
                    </div>
                  </div>
                ))
            )}
          </div>
          <p className="mt-4 text-xs text-slate-400">
            Restricted public view — contact details and internal costs are not shown.
          </p>
        </section>
      </main>
    </div>
  )
}
