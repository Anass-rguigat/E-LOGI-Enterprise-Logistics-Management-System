import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Navigation,
  Radio,
  Search,
  SatelliteDish,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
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
import { organisationApi } from '../warehouse/warehouse.api'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TrackingMap } from './TrackingMap'
import { subscribeOrgVehicles } from './tms.tracking.ws'
import {
  fixQualityFromAccuracy,
  fixQualityLabel,
  trackingStatusFromSeen,
  trackingStatusLabel,
  type FixQuality,
  type TrackingStatus,
  type VehicleLivePatch,
} from './gps.live'
import {
  tmsLocationsApi,
  tmsTrackingApi,
  type TmsGeofence,
  type TmsLiveVehicle,
  type TmsShipment,
  type TmsShipmentTrack,
  type TmsTrackingAlert,
  type TmsTrackingStatus,
  type TmsTripTrack,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'
import { cn } from '@/lib/utils'

function fmtWhen(v: string | null | undefined) {
  return v ? new Date(v).toLocaleString() : '—'
}

function vehicleStatus(v: TmsLiveVehicle): TrackingStatus {
  return (v.trackingStatus as TrackingStatus) || trackingStatusFromSeen(v.hasFix, v.lastSeenAt, v.gpsEnabled)
}

function vehicleQuality(v: TmsLiveVehicle): FixQuality {
  return (v.fixQuality as FixQuality) || fixQualityFromAccuracy(v.accuracyM)
}

function statusBadgeVariant(status: TrackingStatus): 'success' | 'warning' | 'secondary' | 'outline' {
  if (status === 'LIVE') return 'success'
  if (status === 'INTERRUPTED') return 'warning'
  if (status === 'OUTDATED') return 'secondary'
  return 'outline'
}

function applyLivePatch(list: TmsLiveVehicle[], patch: VehicleLivePatch): TmsLiveVehicle[] {
  const id = patch.vehicleId
  if (!id) return list
  const lat = patch.latitude != null ? Number(patch.latitude) : null
  const lng = patch.longitude != null ? Number(patch.longitude) : null
  const hasCoords = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
  return list.map((v) => {
    if (v.id !== id) return v
    if (!hasCoords) {
      return {
        ...v,
        trackingStatus: (patch.trackingStatus as TmsTrackingStatus) || v.trackingStatus,
      }
    }
    const accuracyM =
      patch.accuracyM != null && Number.isFinite(Number(patch.accuracyM))
        ? Number(patch.accuracyM)
        : v.accuracyM
    const lastSeenAt = patch.recordedAt || new Date().toISOString()
    const fixQuality =
      (patch.fixQuality as FixQuality) || fixQualityFromAccuracy(accuracyM)
    const trackingStatus =
      (patch.trackingStatus as TrackingStatus) ||
      trackingStatusFromSeen(true, lastSeenAt, true)
    return {
      ...v,
      hasFix: true,
      latitude: lat,
      longitude: lng,
      lastSeenAt,
      speedKmh:
        patch.speedKmh != null && Number.isFinite(Number(patch.speedKmh))
          ? Number(patch.speedKmh)
          : v.speedKmh,
      headingDeg:
        patch.headingDeg != null && Number.isFinite(Number(patch.headingDeg))
          ? Number(patch.headingDeg)
          : v.headingDeg,
      accuracyM,
      fixQuality,
      trackingStatus: trackingStatus as TmsTrackingStatus,
    }
  })
}

export function TmsTrackingPage() {
  const auth = useAuth()
  const toast = useToast()
  const [orgId, setOrgId] = useState('')
  const [live, setLive] = useState<TmsLiveVehicle[]>([])
  const [alerts, setAlerts] = useState<TmsTrackingAlert[]>([])
  const [geofences, setGeofences] = useState<TmsGeofence[]>([])
  const [lookupQ, setLookupQ] = useState('')
  const [lookupHits, setLookupHits] = useState<TmsShipment[]>([])
  const [selectedShipment, setSelectedShipment] = useState<TmsShipmentTrack | null>(null)
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null)
  const [tripTrack, setTripTrack] = useState<TmsTripTrack | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [wsLive, setWsLive] = useState(false)
  const [geoForm, setGeoForm] = useState({
    name: '',
    locationId: '',
    radiusM: '300',
  })
  const [locations, setLocations] = useState<{ id: string; code: string; name: string }[]>([])
  const [publicLink, setPublicLink] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [v, a, g, locs] = await Promise.all([
        tmsTrackingApi.liveVehicles(org.id),
        tmsTrackingApi.listAlerts(org.id, true),
        tmsTrackingApi.listGeofences(org.id),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setLive(v)
      setAlerts(a)
      setGeofences(g)
      setLocations(locs.map((l) => ({ id: l.id, code: l.code, name: l.name })))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load tracking'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!orgId) return
    const poll = window.setInterval(() => {
      void tmsTrackingApi.liveVehicles(orgId).then(setLive).catch(() => undefined)
      void tmsTrackingApi.listAlerts(orgId, true).then(setAlerts).catch(() => undefined)
    }, 12000)
    let unsub = () => undefined
    try {
      unsub = subscribeOrgVehicles(orgId, (patch) => {
        setWsLive(true)
        setLive((prev) => applyLivePatch(prev, patch))
        // Soft reconcile shortly after push so driver/trip labels stay fresh.
        window.setTimeout(() => {
          void tmsTrackingApi.liveVehicles(orgId).then(setLive).catch(() => undefined)
        }, 2500)
      })
    } catch {
      setWsLive(false)
    }
    return () => {
      window.clearInterval(poll)
      unsub()
    }
  }, [orgId])

  const selected = useMemo(
    () => live.find((v) => v.id === selectedVehicleId) || null,
    [live, selectedVehicleId],
  )

  useEffect(() => {
    if (!selected?.activeTripId) {
      setTripTrack(null)
      return
    }
    let cancelled = false
    void tmsTrackingApi
      .tripTrack(selected.activeTripId)
      .then((t) => {
        if (!cancelled) setTripTrack(t)
      })
      .catch(() => {
        if (!cancelled) setTripTrack(null)
      })
    return () => {
      cancelled = true
    }
  }, [selected?.activeTripId, selected?.lastSeenAt])

  const markers = useMemo(() => {
    const fleet = live
      .filter((v) => v.hasFix && v.latitude != null && v.longitude != null)
      .map((v) => {
        const status = vehicleStatus(v)
        const quality = vehicleQuality(v)
        const liveLabel = status === 'LIVE' ? 'LIVE' : status === 'INTERRUPTED' ? 'PAUSED' : 'STALE'
        return {
          id: v.id,
          lat: Number(v.latitude),
          lng: Number(v.longitude),
          label: `${v.code} · ${liveLabel}${v.driverCode ? ` · ${v.driverCode}` : ''} · ${fixQualityLabel(quality)}`,
          kind: 'vehicle' as const,
          selected: v.id === selectedVehicleId,
          headingDeg: v.headingDeg,
          accuracyM: quality === 'PRECISE' || quality === 'APPROXIMATE' ? v.accuracyM : null,
        }
      })
    const stops =
      tripTrack?.stops
        ?.filter((s) => s.lat != null && s.lng != null)
        .map((s) => ({
          id: `stop-${s.id}`,
          lat: Number(s.lat),
          lng: Number(s.lng),
          label: `${s.seqNo}. ${s.locationName || s.city || s.stopType}`,
          kind:
            s.stopType === 'ORIGIN'
              ? ('origin' as const)
              : s.stopType === 'DESTINATION'
                ? ('destination' as const)
                : ('stop' as const),
        })) || []
    return [...fleet, ...stops]
  }, [live, selectedVehicleId, tripTrack])

  const plannedPath = useMemo(
    () =>
      (tripTrack?.plannedRoute || []).map((p) => ({
        lat: Number(p.lat),
        lng: Number(p.lng),
      })),
    [tripTrack],
  )

  const actualPath = useMemo(
    () =>
      (tripTrack?.positions || []).map((p) => ({
        lat: Number(p.latitude),
        lng: Number(p.longitude),
      })),
    [tripTrack],
  )

  const geoCircles = useMemo(
    () =>
      geofences
        .filter((g) => g.active)
        .map((g) => ({
          id: g.id,
          lat: Number(g.centerLat),
          lng: Number(g.centerLng),
          radiusM: Number(g.radiusM),
          label: g.name,
        })),
    [geofences],
  )

  async function onLookup(event: FormEvent) {
    event.preventDefault()
    if (!lookupQ.trim()) return
    setBusy(true)
    try {
      const hits = await tmsTrackingApi.lookup(orgId, lookupQ.trim())
      setLookupHits(hits)
      if (hits[0]) {
        const track = await tmsTrackingApi.shipmentTimeline(hits[0].id)
        setSelectedShipment(track)
        if (track.vehicleId) setSelectedVehicleId(track.vehicleId)
      } else {
        setSelectedShipment(null)
        toast.danger('No shipment matched')
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Lookup failed'))
    } finally {
      setBusy(false)
    }
  }

  async function createGeofence(event: FormEvent) {
    event.preventDefault()
    if (!geoForm.name.trim()) {
      toast.danger('Name required')
      return
    }
    setBusy(true)
    try {
      await tmsTrackingApi.createGeofence({
        organisationId: orgId,
        name: geoForm.name.trim(),
        locationId: geoForm.locationId || null,
        radiusM: Number(geoForm.radiusM) || 300,
      })
      toast.success('Geofence created')
      setGeoForm({ name: '', locationId: '', radiusM: '300' })
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Geofence failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState label="Loading tracking…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const withGps = live.filter((v) => v.gpsEnabled).length
  const liveCount = live.filter((v) => vehicleStatus(v) === 'LIVE').length
  const onTrip = live.filter((v) => v.activeTripId).length
  const delayed = alerts.filter((a) => a.alertType === 'DELAY').length
  const selectedStatus = selected ? vehicleStatus(selected) : null
  const selectedQuality = selected ? vehicleQuality(selected) : null

  return (
    <section className="space-y-5">
      <PageHeader
        title="Tracking & traceability"
        subtitle="Live driver GPS for active trips — map updates without refresh. Stale or approximate fixes are labeled, never shown as exact."
        actions={
          <div className="flex flex-wrap gap-2">
            <Badge variant={wsLive ? 'success' : 'outline'}>
              {wsLive ? 'WebSocket live' : 'Polling 12s'}
            </Badge>
            <ShadcnButton asChild variant="outline">
              <Link to="/tms/driver-live">Driver live GPS</Link>
            </ShadcnButton>
            <Can any={[TmsPermissions.DISPATCH]}>
              <ShadcnButton
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void tmsTrackingApi
                    .refreshDelays(orgId)
                    .then((r) => {
                      toast.success(`${r.created} delay alert(s)`)
                      void load()
                    })
                    .catch((err) => toast.danger(auth.problemMessage(err, 'Refresh failed')))
                }
              >
                Refresh delays
              </ShadcnButton>
            </Can>
            <Button type="button" variant="secondary" onClick={() => void load()}>
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="On active trip" value={onTrip} hint="Status-tracked fleet" icon={Navigation} />
        <KpiCard label="GPS-equipped" value={withGps} hint="Mobile or vehicle device" icon={SatelliteDish} />
        <KpiCard label="Truly live (&lt;45s)" value={liveCount} hint="Fresh positions only" icon={Radio} />
        <KpiCard label="Open alerts" value={alerts.length} hint={`${delayed} delays`} icon={AlertTriangle} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <TrackingMap
          markers={markers}
          plannedPath={plannedPath}
          actualPath={actualPath}
          geofences={geoCircles}
          heightClassName="h-[32rem]"
          showLegend
          followMode={!!selected && selectedStatus === 'LIVE'}
          followZoom={15}
          onMarkerClick={(id) => {
            if (!id.startsWith('stop-')) setSelectedVehicleId(id)
          }}
        />

        <SectionCard
          title={selected ? selected.code : 'Vehicle focus'}
          description={
            selected
              ? `${selected.plateNumber}${selected.name ? ` · ${selected.name}` : ''}`
              : 'Select a vehicle on the map or in the fleet list'
          }
        >
          {!selected ? (
            <p className="text-sm text-muted-foreground">
              Click a GPS fix or a fleet row to inspect driver, trip, planned road, and the actual route taken.
            </p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2">
                {selected.gpsEnabled ? (
                  <Badge variant={statusBadgeVariant(selectedStatus || 'OFFLINE')}>
                    {trackingStatusLabel(selectedStatus || 'OFFLINE')}
                    {selectedQuality ? ` · ${fixQualityLabel(selectedQuality)}` : ''}
                  </Badge>
                ) : (
                  <Badge variant="outline">No GPS — status only</Badge>
                )}
                {selected.delayed ? <Badge variant="warning">Delayed</Badge> : null}
                {selected.tripStatus ? (
                  <Badge variant="secondary">{selected.tripStatus.replaceAll('_', ' ')}</Badge>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Driver</p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-medium">
                    <UserRound className="size-3.5 text-muted-foreground" />
                    {selected.driverCode || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Speed / heading</p>
                  <p className="mt-0.5 font-medium tabular-nums">
                    {selected.speedKmh != null ? `${Number(selected.speedKmh).toFixed(0)} km/h` : '—'}
                    {selected.headingDeg != null ? ` · ${Number(selected.headingDeg).toFixed(0)}°` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Route</p>
                  <p className="mt-0.5 font-medium">
                    {selected.originCity || '—'} → {selected.destCity || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">ETA</p>
                  <p className="mt-0.5 font-medium">
                    {selected.etaMinutes != null ? `${selected.etaMinutes} min` : '—'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Last fix</p>
                <p className="mt-0.5 font-mono text-xs">
                  {selected.hasFix
                    ? `${Number(selected.latitude).toFixed(5)}, ${Number(selected.longitude).toFixed(5)}`
                    : '—'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmtWhen(selected.lastSeenAt)}
                  {selected.accuracyM != null
                    ? ` · browser/device ±${Math.round(Number(selected.accuracyM))} m`
                    : ''}
                </p>
                {selectedQuality === 'UNRELIABLE' || selectedQuality === 'APPROXIMATE' ? (
                  <p className="mt-1 text-xs text-amber-800">
                    Not shown as exact GPS — device reported weak/approximate accuracy.
                  </p>
                ) : null}
                {selectedStatus === 'INTERRUPTED' || selectedStatus === 'OUTDATED' ? (
                  <p className="mt-1 text-xs text-amber-800">
                    No fresh ping — do not treat this pin as the driver’s current position.
                  </p>
                ) : null}
              </div>

              {tripTrack ? (
                <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={`/tms/trips/${tripTrack.tripId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {tripTrack.number}
                    </Link>
                    <Badge variant="outline">
                      {tripTrack.plannedFromRoadNetwork ? 'Road network' : 'Straight estimate'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Planned {tripTrack.plannedDistanceKm ?? '—'} km · Actual{' '}
                    {tripTrack.actualDistanceKm ?? '—'} km · Trail {tripTrack.positions.length} pts
                  </p>
                  <p className="text-xs">
                    Departed {fmtWhen(tripTrack.actualDeparture || tripTrack.scheduledDeparture)} →{' '}
                    {fmtWhen(tripTrack.actualArrival || tripTrack.scheduledArrival || tripTrack.etaAt)}
                  </p>
                </div>
              ) : selected.activeTripId ? (
                <p className="text-xs text-muted-foreground">Loading trip road data…</p>
              ) : (
                <p className="text-xs text-muted-foreground">No active trip on this vehicle.</p>
              )}

              <div className="flex flex-wrap gap-2">
                <ShadcnButton asChild size="sm" variant="outline">
                  <Link to={`/tms/vehicles/${selected.id}`}>Vehicle</Link>
                </ShadcnButton>
                {selected.activeTripId ? (
                  <ShadcnButton asChild size="sm" variant="outline">
                    <Link to={`/tms/trips/${selected.activeTripId}`}>Open trip</Link>
                  </ShadcnButton>
                ) : null}
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <Tabs defaultValue="fleet">
        <TabsList>
          <TabsTrigger value="fleet">Fleet</TabsTrigger>
          <TabsTrigger value="shipments">Shipment track</TabsTrigger>
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
          <TabsTrigger value="geofences">Geofences</TabsTrigger>
        </TabsList>

        <TabsContent value="fleet" className="mt-4">
          <SectionCard
            title="Fleet board"
            description="GPS-equipped vehicles and units currently on a trip (status tracking when GPS is off)."
            flush
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>GPS</TableHead>
                  <TableHead>Trip / road</TableHead>
                  <TableHead>Last fix</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {live.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-muted-foreground">
                      No trackable vehicles yet — assign trips or configure GPS on vehicles
                    </TableCell>
                  </TableRow>
                ) : (
                  live.map((v) => (
                    <TableRow
                      key={v.id}
                      className={cn(
                        'cursor-pointer',
                        selectedVehicleId === v.id && 'bg-muted/40',
                      )}
                      onClick={() => setSelectedVehicleId(v.id)}
                    >
                      <TableCell>
                        <div className="font-medium">{v.code}</div>
                        <div className="text-xs text-muted-foreground">{v.plateNumber}</div>
                      </TableCell>
                      <TableCell>{v.driverCode || '—'}</TableCell>
                      <TableCell>
                        {v.gpsEnabled ? (
                          <div>
                            <Badge variant={statusBadgeVariant(vehicleStatus(v))}>
                              {trackingStatusLabel(vehicleStatus(v))}
                            </Badge>
                            <div className="mt-1 text-[10px] text-muted-foreground">
                              {v.gpsProvider} · {fixQualityLabel(vehicleQuality(v))}
                            </div>
                          </div>
                        ) : (
                          <Badge variant="outline">NONE</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {v.tripNumber ? (
                          <div>
                            <div className="font-medium">{v.tripNumber}</div>
                            <div className="text-xs text-muted-foreground">
                              {(v.originCity || '—') + ' → ' + (v.destCity || '—')}
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {v.hasFix ? (
                          <>
                            <div className="tabular-nums text-xs">
                              {Number(v.latitude).toFixed(4)}, {Number(v.longitude).toFixed(4)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {v.speedKmh != null ? `${Number(v.speedKmh).toFixed(0)} km/h · ` : ''}
                              {fmtWhen(v.lastSeenAt)}
                            </div>
                          </>
                        ) : (
                          <span className="text-muted-foreground">No fix</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="shipments" className="mt-4 space-y-4">
          <SectionCard title="Track by reference / barcode / shipment #">
            <form onSubmit={onLookup} className="flex flex-wrap items-end gap-3">
              <Field label="Reference / barcode / number" className="min-w-[16rem] flex-1">
                <Input
                  value={lookupQ}
                  onChange={(e) => setLookupQ(e.target.value)}
                  placeholder="SHP-…, REF-…, or package barcode"
                />
              </Field>
              <Button type="submit" loading={busy} className="gap-1.5">
                <Search className="size-4" />
                Lookup
              </Button>
            </form>
            {lookupHits.length > 1 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {lookupHits.map((s) => (
                  <ShadcnButton
                    key={s.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void tmsTrackingApi.shipmentTimeline(s.id).then((t) => {
                        setSelectedShipment(t)
                        if (t.vehicleId) setSelectedVehicleId(t.vehicleId)
                      })
                    }
                  >
                    {s.number}
                  </ShadcnButton>
                ))}
              </div>
            ) : null}
          </SectionCard>

          {selectedShipment ? (
            <SectionCard
              title={`${selectedShipment.number} · ${selectedShipment.status}`}
              description={`${selectedShipment.originCity || 'Origin'} → ${selectedShipment.destCity || 'Destination'}`}
              headerAction={
                <Can any={[TmsPermissions.DISPATCH]}>
                  <ShadcnButton
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void tmsTrackingApi
                        .issuePublicToken(selectedShipment.id)
                        .then((t) => {
                          setPublicLink(`${window.location.origin}${t.publicPath}`)
                          toast.success('Public tracking link created')
                        })
                        .catch((err) =>
                          toast.danger(auth.problemMessage(err, 'Token failed')),
                        )
                    }
                  >
                    Issue public link
                  </ShadcnButton>
                </Can>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Reference</p>
                  <p className="font-medium">{selectedShipment.customerReference || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Vehicle / driver</p>
                  <p className="font-medium">
                    {selectedShipment.vehicleCode || '—'}
                    {selectedShipment.driverCode ? ` · ${selectedShipment.driverCode}` : ''}
                    {!selectedShipment.gpsEnabled ? (
                      <Badge variant="outline" className="ml-2">
                        No GPS
                      </Badge>
                    ) : null}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">ETA</p>
                  <p className="font-medium">
                    {selectedShipment.etaMinutes != null
                      ? `${selectedShipment.etaMinutes} min`
                      : '—'}
                    {selectedShipment.delayed ? (
                      <Badge variant="warning" className="ml-2">
                        Delayed
                      </Badge>
                    ) : null}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Departure / arrival</p>
                  <p className="font-medium text-xs">
                    {fmtWhen(selectedShipment.actualDeparture || selectedShipment.scheduledDeparture)}
                    {' → '}
                    {fmtWhen(selectedShipment.actualArrival || selectedShipment.scheduledArrival)}
                  </p>
                </div>
              </div>
              {publicLink ? (
                <p className="mt-3 rounded-md border bg-muted/30 px-3 py-2 font-mono text-xs break-all">
                  {publicLink}
                </p>
              ) : null}
              <TrackingMap
                className="mt-4"
                heightClassName="h-72"
                showLegend
                markers={[
                  ...(selectedShipment.origin
                    ? [
                        {
                          id: 'o',
                          lat: Number(selectedShipment.origin.lat),
                          lng: Number(selectedShipment.origin.lng),
                          label: 'Origin',
                          kind: 'origin' as const,
                        },
                      ]
                    : []),
                  ...(selectedShipment.destination
                    ? [
                        {
                          id: 'd',
                          lat: Number(selectedShipment.destination.lat),
                          lng: Number(selectedShipment.destination.lng),
                          label: 'Destination',
                          kind: 'destination' as const,
                        },
                      ]
                    : []),
                  ...(selectedShipment.lastPosition
                    ? [
                        {
                          id: 'v',
                          lat: Number(selectedShipment.lastPosition.lat),
                          lng: Number(selectedShipment.lastPosition.lng),
                          label: 'Last GPS',
                          kind: 'vehicle' as const,
                        },
                      ]
                    : []),
                ]}
                plannedPath={(selectedShipment.plannedRoute || []).map((p) => ({
                  lat: Number(p.lat),
                  lng: Number(p.lng),
                }))}
                actualPath={(selectedShipment.positions || []).map((p) => ({
                  lat: Number(p.latitude),
                  lng: Number(p.longitude),
                }))}
              />
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium">Event history</p>
                {selectedShipment.events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No trip events yet</p>
                ) : (
                  selectedShipment.events
                    .slice()
                    .reverse()
                    .slice(0, 20)
                    .map((e) => (
                      <div
                        key={e.id}
                        className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 py-2 text-sm"
                      >
                        <div>
                          <Badge variant="outline" className="mr-2">
                            {e.eventType}
                          </Badge>
                          {e.message}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(e.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </SectionCard>
          ) : null}
        </TabsContent>

        <TabsContent value="alerts" className="mt-4">
          <SectionCard title="Arrival, departure & delay alerts" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Alert</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                      No open alerts
                    </TableCell>
                  </TableRow>
                ) : (
                  alerts.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div className="font-medium">{a.title}</div>
                        <div className="text-xs text-muted-foreground">{a.message}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={a.alertType === 'DELAY' ? 'warning' : 'secondary'}>
                          {a.alertType.replaceAll('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(a.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <ShadcnButton
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void tmsTrackingApi
                                .ackAlert(a.id)
                                .then(() => {
                                  toast.success('Acknowledged')
                                  void load()
                                })
                                .catch((err) =>
                                  toast.danger(auth.problemMessage(err, 'Ack failed')),
                                )
                            }
                          >
                            Ack
                          </ShadcnButton>
                        </Can>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="geofences" className="mt-4 space-y-4">
          <SectionCard title="Create geofence from location">
            <Can any={[TmsPermissions.DISPATCH, TmsPermissions.FLEET_MANAGE]}>
              <form onSubmit={createGeofence} className="grid gap-3 sm:grid-cols-4">
                <Field label="Name" required>
                  <Input
                    value={geoForm.name}
                    onChange={(e) => setGeoForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </Field>
                <Field label="Location">
                  <Select
                    value={geoForm.locationId}
                    onChange={(e) => setGeoForm((f) => ({ ...f, locationId: e.target.value }))}
                    options={[
                      { value: '', label: 'Select warehouse / site…' },
                      ...locations.map((l) => ({
                        value: l.id,
                        label: `${l.code} · ${l.name}`,
                      })),
                    ]}
                  />
                </Field>
                <Field label="Radius (m)">
                  <Input
                    value={geoForm.radiusM}
                    onChange={(e) => setGeoForm((f) => ({ ...f, radiusM: e.target.value }))}
                    inputMode="numeric"
                  />
                </Field>
                <div className="flex items-end">
                  <Button type="submit" loading={busy}>
                    Add geofence
                  </Button>
                </div>
              </form>
            </Can>
          </SectionCard>
          <SectionCard title="Active geofences" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Center</TableHead>
                  <TableHead>Radius</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {geofences.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-medium">{g.name}</TableCell>
                    <TableCell className="tabular-nums text-xs">
                      {Number(g.centerLat).toFixed(5)}, {Number(g.centerLng).toFixed(5)}
                    </TableCell>
                    <TableCell className="tabular-nums">{g.radiusM} m</TableCell>
                    <TableCell>
                      <Badge variant="outline">{g.triggerOn}</Badge>
                    </TableCell>
                    <TableCell>
                      <Can any={[TmsPermissions.DISPATCH, TmsPermissions.FLEET_MANAGE]}>
                        <ShadcnButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() =>
                            void tmsTrackingApi
                              .removeGeofence(g.id)
                              .then(() => {
                                toast.success('Removed')
                                void load()
                              })
                              .catch((err) =>
                                toast.danger(auth.problemMessage(err, 'Delete failed')),
                              )
                          }
                        >
                          Remove
                        </ShadcnButton>
                      </Can>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </section>
  )
}
