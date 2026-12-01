import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CircleDot,
  FilePlus2,
  MapPin,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  Truck,
  UserRoundCheck,
  XCircle,
  type LucideIcon,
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
import {
  tmsDriversApi,
  tmsIncidentsApi,
  tmsLoadingApi,
  tmsLocationsApi,
  tmsModesApi,
  tmsShipmentsApi,
  tmsTripsApi,
  tmsVehiclesApi,
  type TmsDriver,
  type TmsIncident,
  type TmsLocation,
  type TmsMode,
  type TmsShipment,
  type TmsLoadingPlan,
  type TmsTimelineEvent,
  type TmsTrip,
  type TmsTripStatus,
  type TmsVehicle,
} from './tms.api'
import {
  datetimeLocalToIso,
  formatDateTime,
  formatDistanceKm,
  formatEtaMinutes,
  formatTimelineWhen,
  INCIDENT_CATEGORY_LABEL,
  INCIDENT_SEVERITY_BADGE,
  INCIDENT_SEVERITY_LABEL,
  PRIORITY_BADGE_VARIANT,
  PRIORITY_LABEL,
  routeLabel,
  SERVICE_TYPE_LABEL,
  toDatetimeLocalValue,
  tripEventDetail,
  tripEventLabel,
  tripEventTone,
  TRIP_STATUS_LABEL,
  type TripTimelineTone,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <div className="rounded-md border border-border/70 bg-muted/20 px-3 py-2.5">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
    </div>
  )
}

const PIPELINE: TmsTripStatus[] = [
  'PLANNED',
  'ASSIGNED',
  'LOADING',
  'DISPATCHED',
  'IN_TRANSIT',
  'ARRIVED',
  'COMPLETED',
]

const NEXT_STATUS: Partial<Record<TmsTripStatus, TmsTripStatus>> = {
  ASSIGNED: 'LOADING',
  LOADING: 'DISPATCHED',
  DISPATCHED: 'IN_TRANSIT',
  IN_TRANSIT: 'ARRIVED',
  ARRIVED: 'COMPLETED',
}

const EVENT_ICONS: Record<string, LucideIcon> = {
  CREATED: FilePlus2,
  SCHEDULED: CalendarClock,
  ASSIGNED: UserRoundCheck,
  STATUS_CHANGED: Truck,
  STOP_UPDATED: MapPin,
  SHIPMENT_ADDED: PackagePlus,
  SHIPMENT_REMOVED: PackageMinus,
  DELIVERY_CONFIRMED: Package,
  DELIVERY_FAILED: XCircle,
  CANCELLED: XCircle,
  INCIDENT: AlertTriangle,
  NOTE: CircleDot,
}

const TONE_NODE: Record<TripTimelineTone, string> = {
  neutral: 'border-border bg-muted text-muted-foreground',
  progress: 'border-border bg-background text-foreground',
  success: 'border-border bg-muted text-foreground',
  danger: 'border-border bg-muted text-muted-foreground',
}

const STOP_TYPE_LABEL: Record<string, string> = {
  ORIGIN: 'Origin',
  STOP: 'Stop',
  DESTINATION: 'Destination',
}

function StatusPipeline({ status }: { status: TmsTripStatus }) {
  if (status === 'CANCELLED') {
    return (
      <div className="rounded-md border border-border/70 bg-muted/20 px-3 py-2.5 text-sm text-muted-foreground">
        Trip cancelled — pipeline stopped.
      </div>
    )
  }

  const currentIdx = PIPELINE.indexOf(status)

  return (
    <ol className="flex flex-wrap gap-1.5 sm:gap-0">
      {PIPELINE.map((step, idx) => {
        const done = currentIdx > idx
        const current = currentIdx === idx
        return (
          <li key={step} className="flex min-w-0 items-center sm:flex-1">
            <div
              className={cn(
                'flex w-full items-center gap-2 rounded-md border px-2.5 py-2 sm:rounded-none sm:border-y sm:border-l-0 sm:border-r sm:first:rounded-l-md sm:first:border-l sm:last:rounded-r-md',
                current
                  ? 'border-border bg-muted/40'
                  : done
                    ? 'border-border/70 bg-muted/10'
                    : 'border-border/50 bg-background',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]',
                  done || current
                    ? 'border-foreground/20 bg-background text-foreground'
                    : 'border-border text-muted-foreground',
                )}
              >
                {done ? <Check className="size-3" strokeWidth={2.5} /> : idx + 1}
              </span>
              <span
                className={cn(
                  'truncate text-xs',
                  current ? 'font-semibold text-foreground' : 'text-muted-foreground',
                )}
              >
                {TRIP_STATUS_LABEL[step]}
              </span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function TripTimeline({ events }: { events: TmsTimelineEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">No events yet</p>
  }

  return (
    <ol className="relative ml-3 border-l border-border pl-6">
      {events.map((ev, index) => {
        const tone = tripEventTone(ev.eventType, ev.message)
        const title = tripEventLabel(ev.eventType, ev.message)
        const detail = tripEventDetail(ev.eventType, ev.message)
        const when = formatTimelineWhen(ev.createdAt)
        const Icon = EVENT_ICONS[ev.eventType] ?? CircleDot
        const isLast = index === events.length - 1

        return (
          <li key={ev.id} className={cn('relative', isLast ? 'pb-0' : 'pb-5')}>
            <span
              className={cn(
                'absolute -left-[1.95rem] top-0 flex size-7 items-center justify-center rounded-full border',
                TONE_NODE[tone],
              )}
              aria-hidden
            >
              <Icon className="size-3.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="text-sm font-medium leading-snug">{title}</p>
                <time
                  dateTime={ev.createdAt}
                  className="shrink-0 text-xs tabular-nums text-muted-foreground"
                  title={formatDateTime(ev.createdAt)}
                >
                  {when.primary}
                  {when.secondary ? (
                    <span className="ml-1.5 text-muted-foreground/80">· {when.secondary}</span>
                  ) : null}
                </time>
              </div>
              {detail ? <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p> : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function TmsTripDetailPage() {
  const { tripId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [trip, setTrip] = useState<TmsTrip | null>(null)
  const [timeline, setTimeline] = useState<TmsTimelineEvent[]>([])
  const [shipments, setShipments] = useState<TmsShipment[]>([])
  const [incidents, setIncidents] = useState<TmsIncident[]>([])
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [drivers, setDrivers] = useState<TmsDriver[]>([])
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [mode, setMode] = useState<TmsMode | null>(null)
  const [readyShipments, setReadyShipments] = useState<TmsShipment[]>([])
  const [loadingPlan, setLoadingPlan] = useState<TmsLoadingPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showOps, setShowOps] = useState(false)
  const [vehicleId, setVehicleId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [attachShipmentId, setAttachShipmentId] = useState('')
  const [scheduledDeparture, setScheduledDeparture] = useState('')
  const [scheduledArrival, setScheduledArrival] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [failReason, setFailReason] = useState('')

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )

  const load = useCallback(async () => {
    if (!tripId) return
    setLoading(true)
    setError(null)
    try {
      const t = await tmsTripsApi.get(tripId)
      setTrip(t)
      setScheduledDeparture(toDatetimeLocalValue(t.scheduledDeparture))
      setScheduledArrival(toDatetimeLocalValue(t.scheduledArrival))
      setVehicleId(t.vehicleId || '')
      setDriverId(t.driverId || '')
      const [tl, veh, drv, locs, allShipments, modeDoc, tripIncidents, plans] = await Promise.all([
        tmsTripsApi.timeline(tripId),
        tmsVehiclesApi.list({ organisationId: t.organisationId, activeOnly: true }),
        tmsDriversApi.list({ organisationId: t.organisationId, activeOnly: true }),
        tmsLocationsApi.list({ organisationId: t.organisationId, activeOnly: true }),
        tmsShipmentsApi.list({ organisationId: t.organisationId }),
        t.modeId ? tmsModesApi.get(t.modeId).catch(() => null) : Promise.resolve(null),
        tmsIncidentsApi
          .list({ organisationId: t.organisationId, tripId })
          .catch(() => [] as TmsIncident[]),
        tmsLoadingApi
          .listPlans({ organisationId: t.organisationId, tripId })
          .catch(() => [] as TmsLoadingPlan[]),
      ])
      setTimeline(tl)
      setVehicles(veh)
      setDrivers(drv)
      setLocations(locs)
      setMode(modeDoc)
      setIncidents(tripIncidents)
      setLoadingPlan(plans.find((p) => p.status !== 'CANCELLED') || plans[0] || null)
      const linked = await Promise.all(
        t.shipmentIds.map((id) => tmsShipmentsApi.get(id).catch(() => null)),
      )
      setShipments(linked.filter(Boolean) as TmsShipment[])
      setReadyShipments(
        allShipments.filter((s) => s.status === 'READY' || s.status === 'GROUPED'),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load trip'))
    } finally {
      setLoading(false)
    }
  }, [auth, tripId])

  useEffect(() => {
    void load()
  }, [load])

  async function run<T>(fn: () => Promise<T>, ok: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(ok)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState label="Loading trip…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!trip) return null

  const next = NEXT_STATUS[trip.status]
  const terminal = trip.status === 'COMPLETED' || trip.status === 'CANCELLED'
  const canEdit = trip.status === 'PLANNED' || trip.status === 'ASSIGNED'
  const canAssign = trip.status === 'PLANNED' || trip.status === 'ASSIGNED'
  const needsAssign = !trip.vehicleId || !trip.driverId
  const priority = trip.priority ?? 'NORMAL'
  const service = trip.serviceType ?? 'STANDARD'
  const vehicle = trip.vehicleId ? vehicles.find((v) => v.id === trip.vehicleId) : null
  const driver = trip.driverId ? drivers.find((d) => d.id === trip.driverId) : null
  const route = routeLabel(locMap, trip.originLocationId, trip.destLocationId)

  const weightUtil =
    vehicle && (vehicle.maxWeightKg ?? 0) > 0
      ? Math.min(100, Math.round(((trip.totalWeightKg ?? 0) / vehicle.maxWeightKg) * 100))
      : null
  const volumeUtil =
    vehicle && (vehicle.maxVolumeM3 ?? 0) > 0
      ? Math.min(100, Math.round(((trip.totalVolumeM3 ?? 0) / vehicle.maxVolumeM3) * 100))
      : null

  const missing: string[] = []
  if (!trip.scheduledDeparture) missing.push('departure schedule')
  if (needsAssign) missing.push('vehicle & driver')
  if (trip.shipmentIds.length === 0) missing.push('at least one shipment')
  const incompletePlan = trip.status === 'PLANNED' && missing.length > 0
  const showDeliveryActions =
    trip.status === 'IN_TRANSIT' || trip.status === 'ARRIVED' || trip.status === 'DISPATCHED'

  return (
    <section className="space-y-6">
      <BackNav to="/tms/trips" label="Trips" />

      <PageHeader
        title={trip.title || trip.number}
        subtitle={[trip.number, trip.externalReference].filter(Boolean).join(' · ')}
      >
        <StatusBadge status={trip.status} />
        <Badge variant={PRIORITY_BADGE_VARIANT[priority]} className="text-[10px]">
          {PRIORITY_LABEL[priority]}
        </Badge>
        <Badge variant="secondary" className="text-[10px]">
          {SERVICE_TYPE_LABEL[service]}
        </Badge>
      </PageHeader>

      <StatusPipeline status={trip.status} />

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/20 px-3 py-2.5">
        <Can any={[TmsPermissions.CREATE]}>
          {canEdit ? (
            <Link to={`/tms/trips/${trip.id}/edit`}>
              <Button type="button" variant="secondary" className="gap-1.5" disabled={busy}>
                <Pencil className="size-3.5" />
                Edit
              </Button>
            </Link>
          ) : null}
          {canEdit && trip.stops.filter((s) => s.stopType === 'STOP').length >= 2 ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void run(() => tmsTripsApi.optimizeStops(trip.id), 'Stops optimized')
              }
            >
              Optimize route
            </Button>
          ) : null}
        </Can>
        {!terminal ? (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => setShowOps((v) => !v)}
          >
            {showOps ? 'Hide ops' : 'Schedule & fleet'}
          </Button>
        ) : null}
        <Can any={[TmsPermissions.DISPATCH]}>
          {loadingPlan ? (
            <Link to={`/tms/loading/${loadingPlan.id}`}>
              <Button type="button" variant="secondary" className="gap-1.5">
                <Package className="size-3.5" />
                Loading plan {loadingPlan.number}
              </Button>
            </Link>
          ) : trip.shipmentIds.length > 0 && !terminal ? (
            <Button
              type="button"
              variant="secondary"
              className="gap-1.5"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  setBusy(true)
                  try {
                    const created = await tmsLoadingApi.createPlan({
                      organisationId: trip.organisationId,
                      tripId: trip.id,
                      zoneCode: 'DOCK-1',
                      zoneName: 'Loading dock 1',
                    })
                    toast.success('Loading plan created')
                    void navigate(`/tms/loading/${created.id}`)
                  } catch (err) {
                    toast.danger(auth.problemMessage(err, 'Could not create loading plan'))
                  } finally {
                    setBusy(false)
                  }
                })()
              }
            >
              <PackagePlus className="size-3.5" />
              Create loading plan
            </Button>
          ) : null}
          {next ? (
            <Button
              disabled={busy || needsAssign}
              title={needsAssign ? 'Assign vehicle and driver first' : undefined}
              onClick={() =>
                void run(
                  () => tmsTripsApi.advance(trip.id, next),
                  `Advanced to ${TRIP_STATUS_LABEL[next]}`,
                )
              }
            >
              Advance to {TRIP_STATUS_LABEL[next].toLowerCase()}
            </Button>
          ) : null}
        </Can>
        <Can any={[TmsPermissions.CANCEL]}>
          {!terminal ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                const reason =
                  cancelReason.trim() || window.prompt('Cancel reason (optional)') || undefined
                void run(() => tmsTripsApi.cancel(trip.id, reason), 'Trip cancelled')
              }}
            >
              Cancel trip
            </Button>
          ) : null}
        </Can>
      </div>

      {incompletePlan ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border/70 bg-muted/20 px-3 py-2.5 text-sm text-muted-foreground">
          <p>Incomplete plan — still need {missing.join(', ')} before dispatch.</p>
          <Button type="button" variant="secondary" onClick={() => setShowOps(true)}>
            Open ops
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Distance" value={formatDistanceKm(trip.distanceKm) || null} />
        <Metric label="ETA" value={formatEtaMinutes(trip.etaMinutes) || null} />
        <Metric
          label="Cargo"
          value={
            (trip.totalWeightKg ?? 0) > 0 || (trip.totalVolumeM3 ?? 0) > 0
              ? `${trip.totalWeightKg ?? 0} kg · ${trip.totalVolumeM3 ?? 0} m³`
              : trip.shipmentIds.length
                ? `${trip.shipmentIds.length} shipment${trip.shipmentIds.length === 1 ? '' : 's'}`
                : null
          }
        />
        <Metric
          label="Est. cost / CO₂"
          value={
            (trip.estimatedCost ?? 0) > 0 || (trip.co2KgEstimated ?? 0) > 0
              ? [
                  (trip.estimatedCost ?? 0) > 0 ? Number(trip.estimatedCost).toFixed(2) : null,
                  (trip.co2KgEstimated ?? 0) > 0
                    ? `${Number(trip.co2KgEstimated).toFixed(1)} kg CO₂`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : null
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <SectionCard title="Overview" description="Route, fleet and timing">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Fact label="Mode">
                {mode ? (
                  <Link className="underline-offset-2 hover:underline" to="/tms/modes">
                    {mode.code} — {mode.name}
                  </Link>
                ) : null}
              </Fact>
              <Fact label="Route">{route !== '—' ? route : null}</Fact>
              <Fact label="Vehicle">
                {vehicle ? `${vehicle.plateNumber} · ${vehicle.code}` : null}
              </Fact>
              <Fact label="Driver">{driver?.fullName ?? null}</Fact>
              <Fact label="Utilization">
                {weightUtil != null || volumeUtil != null
                  ? [
                      weightUtil != null ? `Weight ${weightUtil}%` : null,
                      volumeUtil != null ? `Volume ${volumeUtil}%` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : null}
              </Fact>
              <Fact label="Actual distance">{formatDistanceKm(trip.actualDistanceKm) || null}</Fact>
              <Fact label="Scheduled departure">
                {formatDateTime(trip.scheduledDeparture) || null}
              </Fact>
              <Fact label="Scheduled arrival">{formatDateTime(trip.scheduledArrival) || null}</Fact>
              <Fact label="Planned loading">{formatDateTime(trip.plannedLoadingAt) || null}</Fact>
              <Fact label="Planned unload">{formatDateTime(trip.plannedUnloadAt) || null}</Fact>
              <Fact label="Actual departure">{formatDateTime(trip.actualDeparture) || null}</Fact>
              <Fact label="Actual arrival">{formatDateTime(trip.actualArrival) || null}</Fact>
              <Fact label="Completed">{formatDateTime(trip.completedAt) || null}</Fact>
            </dl>
            {!vehicle && !driver && !trip.scheduledDeparture ? (
              <p className="text-sm text-muted-foreground">
                No schedule or fleet yet.
                {!terminal ? ' Use Schedule & fleet to plan the trip.' : null}
              </p>
            ) : null}
          </SectionCard>

          {trip.notes?.trim() ? (
            <SectionCard title="Notes">
              <p className="whitespace-pre-wrap text-sm">{trip.notes}</p>
            </SectionCard>
          ) : null}

          {trip.status === 'CANCELLED' ? (
            <SectionCard title="Cancellation">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Fact label="Reason">{trip.cancelReason?.trim() || '—'}</Fact>
                <Fact label="Cancelled at">{formatDateTime(trip.cancelledAt) || null}</Fact>
              </dl>
            </SectionCard>
          ) : null}

          <SectionCard
            title="Shipments"
            description={`${shipments.length} on this trip`}
            headerAction={
              !terminal ? (
                <Can any={[TmsPermissions.ASSIGN]}>
                  <span className="text-xs text-muted-foreground">
                    {readyShipments.length} ready to attach
                  </span>
                </Can>
              ) : null
            }
          >
            {shipments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No shipments attached yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {shipments.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          className="font-mono text-sm font-semibold underline-offset-2 hover:underline"
                          to={`/tms/shipments/${s.id}`}
                        >
                          {s.number}
                        </Link>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">{s.title || 'Untitled'}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        {s.weightKg ?? 0} kg · {s.volumeM3 ?? 0} m³ · {s.packageCount ?? 0} pkg
                      </p>
                    </div>
                    {!terminal ? (
                      <div className="flex flex-wrap gap-1.5">
                        <Can any={[TmsPermissions.DISPATCH]}>
                          {showDeliveryActions ? (
                            <>
                              <Button
                                className="h-8 px-2.5 text-xs"
                                variant="secondary"
                                disabled={busy || s.status === 'DELIVERED'}
                                onClick={() =>
                                  void run(
                                    () => tmsTripsApi.confirmDelivery(trip.id, s.id),
                                    'Delivery confirmed',
                                  )
                                }
                              >
                                Confirm
                              </Button>
                              <Button
                                className="h-8 px-2.5 text-xs"
                                variant="danger"
                                disabled={busy || s.status === 'FAILED'}
                                onClick={() =>
                                  void run(
                                    () =>
                                      tmsTripsApi.failDelivery(
                                        trip.id,
                                        s.id,
                                        failReason || undefined,
                                      ),
                                    'Delivery failed',
                                  )
                                }
                              >
                                Fail
                              </Button>
                            </>
                          ) : null}
                        </Can>
                        <Can any={[TmsPermissions.ASSIGN]}>
                          <Button
                            className="h-8 px-2.5 text-xs"
                            variant="ghost"
                            disabled={
                              busy ||
                              trip.status === 'IN_TRANSIT' ||
                              trip.status === 'ARRIVED' ||
                              terminal
                            }
                            onClick={() =>
                              void run(() => tmsTripsApi.removeShipment(trip.id, s.id), 'Removed')
                            }
                          >
                            Detach
                          </Button>
                        </Can>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            {!terminal ? (
              <div className="mt-2 space-y-3 border-t border-border pt-4">
                <Can any={[TmsPermissions.ASSIGN]}>
                  <div className="flex flex-wrap items-end gap-2">
                    <Field label="Attach shipment" className="min-w-[16rem] flex-1">
                      <Select
                        value={attachShipmentId}
                        onChange={(e) => setAttachShipmentId(e.target.value)}
                        options={[
                          { value: '', label: 'Select ready shipment…' },
                          ...readyShipments.map((s) => ({
                            value: s.id,
                            label: `${s.number} — ${s.title || 'Untitled'}`,
                          })),
                        ]}
                      />
                    </Field>
                    <Button
                      disabled={busy || !attachShipmentId}
                      onClick={() =>
                        void run(
                          () => tmsTripsApi.addShipment(trip.id, attachShipmentId),
                          'Shipment attached',
                        )
                      }
                    >
                      Attach
                    </Button>
                  </div>
                </Can>
                {showDeliveryActions ? (
                  <Field label="Fail reason" className="max-w-md">
                    <Input
                      value={failReason}
                      onChange={(e) => setFailReason(e.target.value)}
                      placeholder="Optional note when failing a delivery"
                    />
                  </Field>
                ) : null}
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            title="Incidents"
            description={
              incidents.length
                ? `${incidents.filter((i) => i.status !== 'RESOLVED').length} open · ${incidents.length} total`
                : 'Operational exceptions on this trip'
            }
            headerAction={
              <Can any={[TmsPermissions.INCIDENT]}>
                <Link to={`/tms/incidents/new?tripId=${trip.id}`}>
                  <Button type="button" variant="secondary" className="h-8 gap-1.5 px-2.5 text-xs">
                    <AlertTriangle className="size-3.5" />
                    Report
                  </Button>
                </Link>
              </Can>
            }
          >
            {incidents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No incidents reported on this trip.</p>
            ) : (
              <ul className="divide-y divide-border">
                {incidents.map((inc) => (
                  <li
                    key={inc.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          className="font-mono text-sm font-semibold underline-offset-2 hover:underline"
                          to={`/tms/incidents/${inc.id}`}
                        >
                          {inc.number}
                        </Link>
                        <StatusBadge status={inc.status} />
                        <Badge
                          variant={INCIDENT_SEVERITY_BADGE[inc.severity] ?? 'secondary'}
                          className="text-[10px]"
                        >
                          {INCIDENT_SEVERITY_LABEL[inc.severity] ?? inc.severity}
                        </Badge>
                      </div>
                      <p className="text-sm">{inc.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          INCIDENT_CATEGORY_LABEL[inc.category] ?? inc.category,
                          formatDateTime(inc.createdAt) || null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {incidents.length > 0 ? (
              <div className="mt-3 border-t border-border pt-3">
                <Link
                  className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                  to={`/tms/incidents?tripId=${trip.id}`}
                >
                  View all on incidents board
                </Link>
              </div>
            ) : null}
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Journey" description="Stops in sequence">
            {trip.stops.length === 0 ? (
              <p className="text-sm text-muted-foreground">No stops on this trip.</p>
            ) : (
              <ol className="relative ml-3 border-l border-border pl-6">
                {trip.stops.map((stop, index) => {
                  const loc = locMap.get(stop.locationId)
                  const isLast = index === trip.stops.length - 1
                  return (
                    <li key={stop.id} className={cn('relative', isLast ? 'pb-0' : 'pb-5')}>
                      <span
                        className="absolute -left-[1.95rem] top-0 flex size-7 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground"
                        aria-hidden
                      >
                        <MapPin className="size-3.5" strokeWidth={1.75} />
                      </span>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">
                            {STOP_TYPE_LABEL[stop.stopType] ?? stop.stopType}
                            <span className="ml-1.5 font-normal text-muted-foreground">
                              #{stop.seqNo}
                            </span>
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {loc ? `${loc.code} · ${loc.name}` : stop.locationId.slice(0, 8)}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {[
                              formatDateTime(stop.plannedArrival)
                                ? `Plan ${formatDateTime(stop.plannedArrival)}`
                                : null,
                              formatDateTime(stop.actualArrival)
                                ? `In ${formatDateTime(stop.actualArrival)}`
                                : null,
                              formatDateTime(stop.actualDeparture)
                                ? `Out ${formatDateTime(stop.actualDeparture)}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'No times yet'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={stop.status} />
                          <Can any={[TmsPermissions.DISPATCH]}>
                            {!terminal ? (
                              <Select
                                className="h-8 w-[8.5rem]"
                                value={stop.status}
                                onChange={(e) =>
                                  void run(
                                    () =>
                                      tmsTripsApi.updateStop(
                                        trip.id,
                                        stop.id,
                                        e.target.value as typeof stop.status,
                                      ),
                                    'Stop updated',
                                  )
                                }
                                options={[
                                  { value: 'PENDING', label: 'Pending' },
                                  { value: 'ARRIVED', label: 'Arrived' },
                                  { value: 'DEPARTED', label: 'Departed' },
                                  { value: 'SKIPPED', label: 'Skipped' },
                                  { value: 'FAILED', label: 'Failed' },
                                ]}
                              />
                            ) : null}
                          </Can>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </SectionCard>

          <SectionCard title="Timeline" description="Operational history">
            <TripTimeline events={timeline} />
          </SectionCard>
        </div>
      </div>

      {showOps && !terminal ? (
        <SectionCard
          title="Schedule & fleet"
          description="Update departure window and assign resources"
          headerAction={
            <Button type="button" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setShowOps(false)}>
              Close
            </Button>
          }
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Schedule
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Scheduled departure">
                  <Input
                    type="datetime-local"
                    value={scheduledDeparture}
                    onChange={(e) => setScheduledDeparture(e.target.value)}
                  />
                </Field>
                <Field label="Scheduled arrival">
                  <Input
                    type="datetime-local"
                    value={scheduledArrival}
                    onChange={(e) => setScheduledArrival(e.target.value)}
                  />
                </Field>
              </div>
              <Can any={[TmsPermissions.CREATE]}>
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () =>
                        tmsTripsApi.schedule(
                          trip.id,
                          datetimeLocalToIso(scheduledDeparture),
                          datetimeLocalToIso(scheduledArrival),
                        ),
                      'Schedule saved',
                    )
                  }
                >
                  Save schedule
                </Button>
              </Can>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Fleet
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Vehicle">
                  <Select
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    disabled={!canAssign}
                    options={[
                      { value: '', label: 'Select vehicle…' },
                      ...vehicles.map((v) => ({
                        value: v.id,
                        label: `${v.plateNumber} · ${v.code}`,
                      })),
                    ]}
                  />
                </Field>
                <Field label="Driver">
                  <Select
                    value={driverId}
                    onChange={(e) => setDriverId(e.target.value)}
                    disabled={!canAssign}
                    options={[
                      { value: '', label: 'Select driver…' },
                      ...drivers.map((d) => ({ value: d.id, label: d.fullName })),
                    ]}
                  />
                </Field>
              </div>
              <Can any={[TmsPermissions.ASSIGN]}>
                <Button
                  disabled={busy || !vehicleId || !driverId || !canAssign}
                  onClick={() =>
                    void run(() => tmsTripsApi.assign(trip.id, vehicleId, driverId), 'Assigned')
                  }
                >
                  Assign vehicle & driver
                </Button>
              </Can>
            </div>
          </div>

          <Can any={[TmsPermissions.CANCEL]}>
            <Field label="Cancel reason" className="max-w-lg">
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Optional — used when cancelling this trip"
              />
            </Field>
          </Can>
        </SectionCard>
      ) : null}
    </section>
  )
}
