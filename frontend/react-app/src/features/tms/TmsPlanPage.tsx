import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Plus,
  Truck,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader, Select, useToast } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { cn } from '@/lib/utils'
import {
  tmsCapacityApi,
  tmsLocationsApi,
  tmsModesApi,
  tmsPlanApi,
  tmsTripsApi,
  type TmsCapacityHorizon,
  type TmsLocation,
  type TmsMode,
  type TmsPlanResources,
  type TmsPriority,
  type TmsTrip,
  type TmsTripStatus,
} from './tms.api'
import {
  addDays,
  dayKey,
  formatDistanceKm,
  formatEtaMinutes,
  PRIORITY_BADGE_VARIANT,
  PRIORITY_LABEL,
  routeLabel,
  SERVICE_TYPE_LABEL,
  startOfDay,
  startOfWeek,
  TRIP_STATUS_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

function formatTime(iso: string | null | undefined) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function formatWeekRange(from: Date) {
  const to = addDays(from, 6)
  const sameMonth = from.getMonth() === to.getMonth()
  if (sameMonth) {
    return `${from.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} – ${to.getDate()}, ${to.getFullYear()}`
  }
  return `${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
}

function formatDayLong(d: Date) {
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

const PRIORITY_WEIGHT: Record<TmsPriority, number> = {
  URGENT: 4,
  HIGH: 3,
  NORMAL: 2,
  LOW: 1,
}

const PRIORITY_ACCENT: Record<TmsPriority, string> = {
  LOW: 'border-l-zinc-300',
  NORMAL: 'border-l-zinc-400',
  HIGH: 'border-l-zinc-600',
  URGENT: 'border-l-foreground',
}

function sortTrips(a: TmsTrip, b: TmsTrip) {
  const ta = a.scheduledDeparture ? new Date(a.scheduledDeparture).getTime() : 0
  const tb = b.scheduledDeparture ? new Date(b.scheduledDeparture).getTime() : 0
  if (ta !== tb) return ta - tb
  return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0)
}

function needsFleet(t: TmsTrip) {
  return !t.vehicleId || !t.driverId
}

function defaultDepartureIso(day: Date) {
  const d = new Date(day)
  d.setHours(8, 0, 0, 0)
  return d.toISOString()
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

type PlanView = 'week' | 'month' | 'resources'

function TripPlanCard({
  trip,
  locMap,
  modeMap,
  compact,
  onSchedule,
  scheduling,
}: {
  trip: TmsTrip
  locMap: Map<string, { code: string; name: string }>
  modeMap: Map<string, TmsMode>
  compact?: boolean
  onSchedule?: () => void
  scheduling?: boolean
}) {
  const time = formatTime(trip.scheduledDeparture)
  const priority = trip.priority ?? 'NORMAL'
  const mode = modeMap.get(trip.modeId)
  const route = routeLabel(locMap, trip.originLocationId, trip.destLocationId)
  const fleetGap = needsFleet(trip)

  if (compact) {
    return (
      <Link
        to={`/tms/trips/${trip.id}`}
        title={`${trip.number} · ${trip.title}`}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'group block rounded-md border border-border/80 border-l-[3px] bg-background px-1.5 py-1.5 transition',
          'hover:border-foreground/25 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          PRIORITY_ACCENT[priority],
        )}
      >
        <div className="flex items-center gap-1">
          <span className="min-w-0 flex-1 truncate font-mono text-[10px] font-semibold tabular-nums">
            {time || '—'}
          </span>
          {fleetGap ? (
            <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50" title="Needs fleet" />
          ) : null}
        </div>
        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground group-hover:text-foreground">
          {trip.title}
        </p>
      </Link>
    )
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-border border-l-[3px] bg-background p-3.5 transition',
        'hover:border-foreground/20 hover:bg-muted/10',
        PRIORITY_ACCENT[priority],
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-[4.5rem] shrink-0">
          {time ? (
            <p className="font-mono text-[15px] font-semibold tabular-nums leading-none tracking-tight">
              {time}
            </p>
          ) : (
            <p className="text-xs font-medium text-muted-foreground">Unscheduled</p>
          )}
          <p className="mt-1.5 truncate font-mono text-[10px] text-muted-foreground">{trip.number}</p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                to={`/tms/trips/${trip.id}`}
                className="text-sm font-semibold leading-snug underline-offset-2 hover:underline"
              >
                {trip.title}
              </Link>
              <p className="mt-1 text-xs text-muted-foreground">
                {route !== '—' ? route : 'No route'}
                {mode ? ` · ${mode.code}` : ''}
              </p>
            </div>
            <Link
              to={`/tms/trips/${trip.id}`}
              className="mt-0.5 text-muted-foreground/40 transition hover:text-foreground"
              aria-label="Open trip"
            >
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={trip.status} />
            <Badge variant={PRIORITY_BADGE_VARIANT[priority]} className="text-[10px]">
              {PRIORITY_LABEL[priority]}
            </Badge>
            <Badge variant="secondary" className="text-[10px]">
              {SERVICE_TYPE_LABEL[trip.serviceType ?? 'STANDARD']}
            </Badge>
            {formatDistanceKm(trip.distanceKm) ? (
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {formatDistanceKm(trip.distanceKm)}
                {formatEtaMinutes(trip.etaMinutes) ? ` · ${formatEtaMinutes(trip.etaMinutes)}` : ''}
              </span>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Truck className="size-3" />
              {trip.vehicleId ? 'Vehicle set' : 'No vehicle'}
            </span>
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-3" />
              {trip.driverId ? 'Driver set' : 'No driver'}
            </span>
            <span>
              {trip.shipmentIds?.length ?? 0} shipment
              {(trip.shipmentIds?.length ?? 0) === 1 ? '' : 's'}
            </span>
          </div>

          {onSchedule ? (
            <div className="mt-3">
              <Can any={[TmsPermissions.CREATE]}>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-8 gap-1.5 text-xs"
                  disabled={scheduling}
                  onClick={onSchedule}
                >
                  <CalendarClock className="size-3.5" />
                  Schedule for this day
                </Button>
              </Can>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function TmsPlanPage() {
  const auth = useAuth()
  const toast = useToast()
  const [view, setView] = useState<PlanView>('week')
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [monthStart, setMonthStart] = useState(() => startOfMonth(new Date()))
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()))
  const [scheduled, setScheduled] = useState<TmsTrip[]>([])
  const [unscheduled, setUnscheduled] = useState<TmsTrip[]>([])
  const [resources, setResources] = useState<TmsPlanResources | null>(null)
  const [capacity, setCapacity] = useState<TmsCapacityHorizon | null>(null)
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [modes, setModes] = useState<TmsMode[]>([])
  const [priorityFilter, setPriorityFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modeFilter, setModeFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [schedulingId, setSchedulingId] = useState<string | null>(null)

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  )

  const monthDays = useMemo(() => {
    const first = startOfMonth(monthStart)
    const gridStart = startOfWeek(first)
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  }, [monthStart])

  const fetchWindow = useMemo(() => {
    if (view === 'month') {
      const from = startOfWeek(startOfMonth(monthStart))
      const to = addDays(from, 42)
      return { from: from.toISOString(), to: to.toISOString() }
    }
    const from = addDays(weekStart, -7)
    const to = addDays(weekStart, 14)
    return { from: from.toISOString(), to: to.toISOString() }
  }, [view, weekStart, monthStart])

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )
  const modeMap = useMemo(() => new Map(modes.map((m) => [m.id, m])), [modes])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [board, locs, mds, res, cap] = await Promise.all([
        tmsPlanApi.board({
          organisationId: org.id,
          from: fetchWindow.from,
          to: fetchWindow.to,
        }),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
        tmsModesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsPlanApi.resources({
          organisationId: org.id,
          from: fetchWindow.from,
          to: fetchWindow.to,
        }),
        tmsCapacityApi.horizon({
          organisationId: org.id,
          from: fetchWindow.from,
          to: fetchWindow.to,
        }),
      ])
      setScheduled(board.scheduled)
      setUnscheduled(board.unscheduled)
      setLocations(locs)
      setModes(mds)
      setResources(res)
      setCapacity(cap)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load plan'))
    } finally {
      setLoading(false)
    }
  }, [auth, fetchWindow.from, fetchWindow.to])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const key = dayKey(selectedDay)
    const inWeek = weekDays.some((d) => dayKey(d) === key)
    if (!inWeek) setSelectedDay(weekStart)
  }, [weekDays, weekStart, selectedDay])

  const filterTrip = useCallback(
    (t: TmsTrip) => {
      if (priorityFilter && t.priority !== priorityFilter) return false
      if (statusFilter && t.status !== statusFilter) return false
      if (modeFilter && t.modeId !== modeFilter) return false
      return true
    },
    [modeFilter, priorityFilter, statusFilter],
  )

  const filteredScheduled = useMemo(
    () => scheduled.filter(filterTrip),
    [scheduled, filterTrip],
  )
  const filteredUnscheduled = useMemo(
    () => unscheduled.filter(filterTrip),
    [unscheduled, filterTrip],
  )

  const byDay = useMemo(() => {
    const map = new Map<string, TmsTrip[]>()
    for (const day of weekDays) map.set(dayKey(day), [])
    for (const t of filteredScheduled) {
      if (!t.scheduledDeparture) continue
      const key = dayKey(new Date(t.scheduledDeparture))
      const list = map.get(key)
      if (list) list.push(t)
    }
    for (const list of map.values()) list.sort(sortTrips)
    return map
  }, [filteredScheduled, weekDays])

  const byMonthDay = useMemo(() => {
    const map = new Map<string, TmsTrip[]>()
    for (const day of monthDays) map.set(dayKey(day), [])
    for (const t of filteredScheduled) {
      if (!t.scheduledDeparture) continue
      const key = dayKey(new Date(t.scheduledDeparture))
      const list = map.get(key)
      if (list) list.push(t)
    }
    for (const list of map.values()) list.sort(sortTrips)
    return map
  }, [filteredScheduled, monthDays])

  const didAutoSelect = useRef(false)
  useEffect(() => {
    if (loading || didAutoSelect.current) return
    const selectedHas = (byDay.get(dayKey(selectedDay)) || []).length > 0
    if (selectedHas) {
      didAutoSelect.current = true
      return
    }
    const firstBusy = weekDays.find((d) => (byDay.get(dayKey(d)) || []).length > 0)
    if (firstBusy) {
      setSelectedDay(firstBusy)
      didAutoSelect.current = true
    }
  }, [loading, byDay, weekDays, selectedDay])

  const selectedKey = dayKey(selectedDay)
  const selectedItems = byDay.get(selectedKey) || []
  const todayKey = dayKey(new Date())
  const isCurrentWeek = dayKey(weekStart) === dayKey(startOfWeek(new Date()))

  const stats = useMemo(() => {
    const weekKeys = new Set(weekDays.map(dayKey))
    const inWeek = filteredScheduled.filter(
      (t) => t.scheduledDeparture && weekKeys.has(dayKey(new Date(t.scheduledDeparture))),
    )
    return {
      weekTotal: inWeek.length,
      today: inWeek.filter((t) => dayKey(new Date(t.scheduledDeparture!)) === todayKey).length,
      unscheduled: filteredUnscheduled.length,
      needsFleet: [...inWeek, ...filteredUnscheduled].filter(needsFleet).length,
      highPriority: [...inWeek, ...filteredUnscheduled].filter(
        (t) => t.priority === 'HIGH' || t.priority === 'URGENT',
      ).length,
    }
  }, [filteredScheduled, filteredUnscheduled, todayKey, weekDays])

  function goWeek(delta: number) {
    didAutoSelect.current = false
    setWeekStart((prev) => addDays(prev, delta * 7))
  }

  function goToday() {
    const now = startOfDay(new Date())
    didAutoSelect.current = false
    setWeekStart(startOfWeek(now))
    setSelectedDay(now)
  }

  async function scheduleForSelectedDay(tripId: string) {
    setSchedulingId(tripId)
    try {
      await tmsTripsApi.schedule(tripId, defaultDepartureIso(selectedDay))
      toast.success(`Scheduled for ${formatDayLong(selectedDay)}`)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Schedule failed'))
    } finally {
      setSchedulingId(null)
    }
  }

  if (loading && scheduled.length === 0 && unscheduled.length === 0 && !error) {
    return <LoadingState label="Loading planning board…" />
  }
  if (error && scheduled.length === 0 && unscheduled.length === 0) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Trip planning"
        subtitle="Week, month and resource calendar — schedule backlog, review fleet capacity."
      >
        <div className="flex rounded-md border border-border p-0.5">
          {(
            [
              ['week', 'Week'],
              ['month', 'Month'],
              ['resources', 'Resources'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium',
                view === id ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <Select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          options={[
            { value: '', label: 'All priorities' },
            { value: 'URGENT', label: 'Urgent' },
            { value: 'HIGH', label: 'High' },
            { value: 'NORMAL', label: 'Normal' },
            { value: 'LOW', label: 'Low' },
          ]}
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: '', label: 'All statuses' },
            ...(
              [
                'PLANNED',
                'ASSIGNED',
                'LOADING',
                'DISPATCHED',
                'IN_TRANSIT',
                'ARRIVED',
                'COMPLETED',
              ] as TmsTripStatus[]
            ).map((s) => ({ value: s, label: TRIP_STATUS_LABEL[s] })),
          ]}
        />
        <Select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          options={[
            { value: '', label: 'All modes' },
            ...modes.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` })),
          ]}
        />
        <Can any={[TmsPermissions.CREATE]}>
          <Link to="/tms/trips/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              New trip
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'This week', value: stats.weekTotal, hint: 'Scheduled departures' },
          { label: 'Today', value: stats.today, hint: 'Leaving today' },
          { label: 'Unscheduled', value: stats.unscheduled, hint: 'Needs a departure' },
          { label: 'Needs fleet', value: stats.needsFleet, hint: 'No vehicle or driver' },
          { label: 'High / urgent', value: stats.highPriority, hint: 'Priority attention' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-muted/30 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {s.label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{s.value}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          {view === 'month' ? (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMonthStart((m) => addMonths(m, -1))}
                aria-label="Previous month"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMonthStart((m) => addMonths(m, 1))}
                aria-label="Next month"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  const now = new Date()
                  setMonthStart(startOfMonth(now))
                  setSelectedDay(startOfDay(now))
                }}
              >
                Today
              </Button>
              <p className="ml-2 text-sm font-semibold tracking-tight text-foreground">
                {monthStart.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </p>
            </>
          ) : (
            <>
              <Button type="button" variant="secondary" onClick={() => goWeek(-1)} aria-label="Previous week">
                <ChevronLeft className="size-4" />
              </Button>
              <Button type="button" variant="secondary" onClick={() => goWeek(1)} aria-label="Next week">
                <ChevronRight className="size-4" />
              </Button>
              <Button type="button" variant="ghost" onClick={goToday} disabled={isCurrentWeek}>
                Today
              </Button>
              <p className="ml-2 text-sm font-semibold tracking-tight text-foreground">
                {formatWeekRange(weekStart)}
              </p>
            </>
          )}
        </div>
        <Button type="button" variant="ghost" disabled={loading} onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {view === 'month' ? (
        <section className="overflow-hidden rounded-xl border border-border bg-background">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="border-r border-border px-1 py-2 last:border-r-0">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-border">
            {monthDays.map((day) => {
              const key = dayKey(day)
              const items = byMonthDay.get(key) || []
              const inMonth = day.getMonth() === monthStart.getMonth()
              const isToday = key === todayKey
              const isSelected = key === selectedKey
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day)
                    setView('week')
                    setWeekStart(startOfWeek(day))
                  }}
                  className={cn(
                    'min-h-[5.5rem] space-y-1 border-b border-border p-1.5 text-left align-top',
                    !inMonth && 'bg-muted/20 text-muted-foreground',
                    isSelected && 'bg-muted/40',
                    isToday && 'ring-1 ring-inset ring-border',
                  )}
                >
                  <span className="text-xs font-semibold tabular-nums">{day.getDate()}</span>
                  {items.slice(0, 3).map((t) => (
                    <span
                      key={t.id}
                      className="block truncate rounded bg-muted/50 px-1 py-0.5 font-mono text-[10px]"
                    >
                      {t.number}
                    </span>
                  ))}
                  {items.length > 3 ? (
                    <span className="text-[10px] text-muted-foreground">+{items.length - 3}</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      {view === 'resources' ? (
        <div className="grid gap-4">
          <section className="overflow-hidden rounded-xl border border-border bg-background">
            <header className="border-b border-border bg-muted/30 px-4 py-3">
              <h2 className="text-sm font-semibold">Vehicle lanes</h2>
              <p className="text-xs text-muted-foreground">Bookings in the current window</p>
            </header>
            <div className="divide-y divide-border">
              {(resources?.vehicles || []).map((lane) => (
                <div key={lane.resourceId} className="grid gap-2 px-4 py-3 sm:grid-cols-[10rem_1fr]">
                  <div>
                    <p className="font-mono text-xs font-semibold">{lane.code}</p>
                    <p className="text-xs text-muted-foreground">{lane.label}</p>
                    <p className="text-[10px] text-muted-foreground">{lane.operationalStatus}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {lane.bookings.length === 0 ? (
                      <span className="text-xs text-muted-foreground">Free</span>
                    ) : (
                      lane.bookings.map((b) => (
                        <Link
                          key={b.tripId}
                          to={`/tms/trips/${b.tripId}`}
                          className="rounded border border-border bg-muted/30 px-2 py-1 text-[11px] hover:bg-muted/50"
                        >
                          <span className="font-mono font-semibold">{b.tripNumber}</span>
                          <span className="ml-1 text-muted-foreground">
                            {formatTime(b.scheduledDeparture)}
                          </span>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-border bg-background">
            <header className="border-b border-border bg-muted/30 px-4 py-3">
              <h2 className="text-sm font-semibold">Driver lanes</h2>
            </header>
            <div className="divide-y divide-border">
              {(resources?.drivers || []).map((lane) => (
                <div key={lane.resourceId} className="grid gap-2 px-4 py-3 sm:grid-cols-[10rem_1fr]">
                  <div>
                    <p className="text-xs font-semibold">{lane.label}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">{lane.code}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {lane.bookings.length === 0 ? (
                      <span className="text-xs text-muted-foreground">Free</span>
                    ) : (
                      lane.bookings.map((b) => (
                        <Link
                          key={b.tripId}
                          to={`/tms/trips/${b.tripId}`}
                          className="rounded border border-border bg-muted/30 px-2 py-1 text-[11px] hover:bg-muted/50"
                        >
                          <span className="font-mono font-semibold">{b.tripNumber}</span>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-border bg-background">
            <header className="border-b border-border bg-muted/30 px-4 py-3">
              <h2 className="text-sm font-semibold">Fleet capacity horizon</h2>
              <p className="text-xs text-muted-foreground">
                Booked weight / volume / pallets vs vehicle limits
              </p>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-4 py-2 font-medium">Vehicle</th>
                    <th className="px-2 py-2 font-medium">Trips</th>
                    <th className="px-2 py-2 font-medium">Weight %</th>
                    <th className="px-2 py-2 font-medium">Volume %</th>
                    <th className="px-2 py-2 font-medium">Pallets %</th>
                  </tr>
                </thead>
                <tbody>
                  {(capacity?.vehicles || []).map((v) => (
                    <tr key={v.vehicleId} className="border-b border-border/70">
                      <td className="px-4 py-2">
                        <p className="font-mono text-xs font-semibold">{v.plateNumber}</p>
                        <p className="text-[10px] text-muted-foreground">{v.code}</p>
                      </td>
                      <td className="px-2 py-2 tabular-nums">{v.overlappingTrips}</td>
                      <td className="px-2 py-2 tabular-nums">{v.weightUtilizationPct}%</td>
                      <td className="px-2 py-2 tabular-nums">{v.volumeUtilizationPct}%</td>
                      <td className="px-2 py-2 tabular-nums">{v.palletUtilizationPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      {view === 'week' ? (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(20rem,1fr)]">
        <section className="overflow-hidden rounded-xl border border-border bg-background">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40">
            {weekDays.map((day) => {
              const key = dayKey(day)
              const count = byDay.get(key)?.length || 0
              const isToday = key === todayKey
              const isSelected = key === selectedKey
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    'relative flex flex-col items-center gap-0.5 border-r border-border px-1 py-2.5 text-center transition last:border-r-0',
                    'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    isSelected && 'bg-foreground text-background hover:bg-foreground',
                    !isSelected && isToday && 'bg-muted/70',
                  )}
                >
                  <span
                    className={cn(
                      'text-[10px] font-semibold uppercase tracking-wider',
                      isSelected ? 'text-background/70' : 'text-muted-foreground',
                    )}
                  >
                    {day.toLocaleDateString(undefined, { weekday: 'short' })}
                  </span>
                  <span className="text-lg font-semibold tabular-nums leading-none">
                    {day.getDate()}
                  </span>
                  <span
                    className={cn(
                      'mt-1 inline-flex min-w-[1.25rem] justify-center rounded-full px-1.5 text-[10px] tabular-nums',
                      isSelected
                        ? 'bg-background/15 text-background'
                        : count > 0
                          ? 'bg-foreground/10 text-foreground'
                          : 'text-muted-foreground',
                    )}
                  >
                    {count}
                  </span>
                  {isToday && !isSelected ? (
                    <span className="absolute bottom-1 size-1 rounded-full bg-foreground" />
                  ) : null}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-7 divide-x divide-border">
            {weekDays.map((day) => {
              const key = dayKey(day)
              const items = byDay.get(key) || []
              const isSelected = key === selectedKey
              const isToday = key === todayKey
              return (
                <div
                  key={key}
                  className={cn(
                    'min-h-[12rem] space-y-1.5 p-1.5 sm:min-h-[14rem] sm:p-2',
                    isSelected && 'bg-muted/25',
                    isToday && !isSelected && 'bg-muted/10',
                    'cursor-pointer',
                  )}
                  onClick={() => setSelectedDay(day)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedDay(day)
                  }}
                  role="presentation"
                >
                  {items.length === 0 ? (
                    <p className="px-1 py-8 text-center text-[11px] text-muted-foreground/60">—</p>
                  ) : (
                    items
                      .slice(0, 5)
                      .map((t) => (
                        <TripPlanCard
                          key={t.id}
                          trip={t}
                          locMap={locMap}
                          modeMap={modeMap}
                          compact
                        />
                      ))
                  )}
                  {items.length > 5 ? (
                    <button
                      type="button"
                      className="w-full rounded-md px-1 py-1 text-[10px] text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedDay(day)
                      }}
                    >
                      +{items.length - 5} more
                    </button>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="overflow-hidden rounded-xl border border-border bg-background">
            <header className="border-b border-border bg-muted/30 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Day agenda
              </p>
              <h2 className="mt-0.5 text-sm font-semibold">{formatDayLong(selectedDay)}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {selectedItems.length} departure{selectedItems.length === 1 ? '' : 's'}
              </p>
            </header>
            <div className="space-y-3 p-3">
              {selectedItems.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-muted-foreground">
                  No departures this day.
                </p>
              ) : (
                selectedItems.map((t) => (
                  <TripPlanCard key={t.id} trip={t} locMap={locMap} modeMap={modeMap} />
                ))
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-border bg-background">
            <header className="border-b border-border bg-muted/30 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Unscheduled backlog
              </p>
              <h2 className="mt-0.5 text-sm font-semibold">
                {filteredUnscheduled.length} trip
                {filteredUnscheduled.length === 1 ? '' : 's'} awaiting departure
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Schedule onto {formatDayLong(selectedDay)}
              </p>
            </header>
            <div className="space-y-3 p-3">
              {filteredUnscheduled.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-muted-foreground">
                  Backlog is clear.
                </p>
              ) : (
                filteredUnscheduled.map((t) => (
                  <TripPlanCard
                    key={t.id}
                    trip={t}
                    locMap={locMap}
                    modeMap={modeMap}
                    onSchedule={() => void scheduleForSelectedDay(t.id)}
                    scheduling={schedulingId === t.id}
                  />
                ))
              )}
            </div>
          </section>
        </aside>
      </div>
      ) : null}
    </div>
  )
}
