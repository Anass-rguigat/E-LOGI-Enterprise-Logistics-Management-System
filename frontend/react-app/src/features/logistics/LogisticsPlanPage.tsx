import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import type { Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader, Select } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  logisticsRequestsApi,
  type LogisticsPriority,
  type LogisticsRequest,
} from './logistics.api'

function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

function startOfWeek(d: Date) {
  const x = startOfDay(d)
  const day = x.getDay()
  const diff = day === 0 ? -6 : 1 - day // Monday start
  return addDays(x, diff)
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatTime(iso: string | null) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function formatDayLong(d: Date) {
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

function formatWeekRange(from: Date) {
  const to = addDays(from, 6)
  const sameMonth = from.getMonth() === to.getMonth()
  if (sameMonth) {
    return `${from.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} – ${to.getDate()}, ${to.getFullYear()}`
  }
  return `${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
}

const PRIORITY_WEIGHT: Record<string, number> = {
  LOW: 1,
  NORMAL: 2,
  HIGH: 3,
  URGENT: 4,
}

const PRIORITY_ACCENT: Record<LogisticsPriority, string> = {
  LOW: 'border-l-zinc-300',
  NORMAL: 'border-l-zinc-400',
  HIGH: 'border-l-amber-500',
  URGENT: 'border-l-red-500',
}

const PRIORITY_DOT: Record<LogisticsPriority, string> = {
  LOW: 'bg-zinc-300',
  NORMAL: 'bg-zinc-400',
  HIGH: 'bg-amber-500',
  URGENT: 'bg-red-500',
}

const TYPE_SHORT: Record<string, string> = {
  INTERNAL_MOVE: 'Internal',
  WAREHOUSE_TRANSFER: 'Transfer',
  WAREHOUSE_TO_WAREHOUSE: 'WH → WH',
  DEPT_TO_WAREHOUSE: 'Dept',
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  VALIDATED: 'Validated',
  APPROVED: 'Approved',
  IN_PROGRESS: 'In progress',
  AWAITING_VALIDATION: 'Awaiting confirm',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

const STATUS_VARIANT: Record<
  string,
  'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline'
> = {
  DRAFT: 'outline',
  VALIDATED: 'success',
  APPROVED: 'success',
  IN_PROGRESS: 'default',
  AWAITING_VALIDATION: 'warning',
  COMPLETED: 'secondary',
  CANCELLED: 'outline',
}

function sortRequests(a: LogisticsRequest, b: LogisticsRequest) {
  const ta = a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0
  const tb = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0
  if (ta !== tb) return ta - tb
  return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0)
}

function PlanEventCard({ r, compact }: { r: LogisticsRequest; compact?: boolean }) {
  const time = formatTime(r.scheduledAt)
  const due = formatTime(r.dueAt)
  const awaitingSpawn = r.status === 'APPROVED' && !r.tasksSpawnedAt
  const typeLabel = TYPE_SHORT[r.requestType] || r.requestType
  const priority = r.priority

  if (compact) {
    return (
      <Link
        to={`/logistics/requests/${r.id}`}
        title={`${r.number} · ${r.title}`}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'group block rounded-md border border-border/80 border-l-[3px] bg-background px-1.5 py-1.5 transition',
          'hover:border-foreground/25 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          PRIORITY_ACCENT[priority] || 'border-l-zinc-400',
        )}
      >
        <div className="flex items-center gap-1">
          <span
            className={cn('size-1.5 shrink-0 rounded-full', PRIORITY_DOT[priority] || 'bg-zinc-400')}
            aria-hidden
          />
          {time ? (
            <span className="min-w-0 flex-1 truncate font-mono text-[10px] font-semibold tabular-nums text-foreground">
              {time}
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
              —
            </span>
          )}
        </div>
        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground group-hover:text-foreground">
          {r.title}
        </p>
      </Link>
    )
  }

  return (
    <Link
      to={`/logistics/requests/${r.id}`}
      className={cn(
        'group block rounded-xl border border-border border-l-[3px] bg-background p-3.5 transition',
        'hover:border-foreground/30 hover:bg-muted/20 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        PRIORITY_ACCENT[priority] || 'border-l-zinc-400',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-[4.25rem] shrink-0">
          {time ? (
            <p className="font-mono text-[15px] font-semibold tabular-nums leading-none tracking-tight text-foreground">
              {time}
            </p>
          ) : (
            <p className="text-xs font-medium text-muted-foreground">Unscheduled</p>
          )}
          <p className="mt-1.5 truncate font-mono text-[10px] text-muted-foreground">{r.number}</p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold leading-snug text-foreground">{r.title}</p>
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground/35 transition group-hover:translate-x-0.5 group-hover:text-foreground" />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Badge
              variant={STATUS_VARIANT[r.status] ?? 'outline'}
              className="text-[10px] font-medium"
            >
              {STATUS_LABEL[r.status] ?? r.status}
            </Badge>
            <span className="inline-flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
              <span>{typeLabel}</span>
              <span aria-hidden className="text-border">
                ·
              </span>
              <span
                className={cn(
                  'font-medium',
                  priority === 'URGENT' && 'text-red-600',
                  priority === 'HIGH' && 'text-amber-700',
                )}
              >
                {priority === 'NORMAL'
                  ? 'Normal'
                  : priority === 'LOW'
                    ? 'Low'
                    : priority === 'HIGH'
                      ? 'High'
                      : 'Urgent'}
              </span>
              {due ? (
                <>
                  <span aria-hidden className="text-border">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="size-3" />
                    due {due}
                  </span>
                </>
              ) : null}
            </span>
          </div>
        </div>
      </div>

      {awaitingSpawn ? (
        <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
          <Sparkles className="size-3.5 shrink-0" />
          Awaiting task spawn
        </div>
      ) : r.tasksSpawnedAt ? (
        <p className="mt-2.5 text-[11px] text-muted-foreground">Warehouse tasks ready</p>
      ) : null}
    </Link>
  )
}

export function LogisticsPlanPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<LogisticsRequest[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchWindow = useMemo(() => {
    const from = addDays(weekStart, -7)
    const to = addDays(weekStart, 14)
    return { from: from.toISOString(), to: to.toISOString() }
  }, [weekStart])

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, plan] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        logisticsRequestsApi.plan({
          warehouseId: warehouseId || undefined,
          from: fetchWindow.from,
          to: fetchWindow.to,
        }),
      ])
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      setRows(plan)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load plan'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId, fetchWindow.from, fetchWindow.to])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const key = dayKey(selectedDay)
    const inWeek = weekDays.some((d) => dayKey(d) === key)
    if (!inWeek) setSelectedDay(weekStart)
  }, [weekDays, weekStart, selectedDay])

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (priorityFilter && r.priority !== priorityFilter) return false
      if (statusFilter && r.status !== statusFilter) return false
      return true
    })
  }, [rows, priorityFilter, statusFilter])

  const byDay = useMemo(() => {
    const map = new Map<string, LogisticsRequest[]>()
    for (const day of weekDays) map.set(dayKey(day), [])
    for (const r of filtered) {
      if (!r.scheduledAt) continue
      const key = dayKey(new Date(r.scheduledAt))
      const list = map.get(key)
      if (list) list.push(r)
    }
    for (const list of map.values()) list.sort(sortRequests)
    return map
  }, [filtered, weekDays])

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

  const stats = useMemo(() => {
    const weekKeys = new Set(weekDays.map(dayKey))
    const inWeek = filtered.filter(
      (r) => r.scheduledAt && weekKeys.has(dayKey(new Date(r.scheduledAt))),
    )
    const today = dayKey(new Date())
    return {
      weekTotal: inWeek.length,
      today: inWeek.filter((r) => dayKey(new Date(r.scheduledAt!)) === today).length,
      awaitingSpawn: inWeek.filter((r) => r.status === 'APPROVED' && !r.tasksSpawnedAt).length,
      urgent: inWeek.filter((r) => r.priority === 'URGENT' || r.priority === 'HIGH').length,
    }
  }, [filtered, weekDays])

  const todayKey = dayKey(new Date())
  const isCurrentWeek = dayKey(weekStart) === dayKey(startOfWeek(new Date()))

  function goWeek(delta: number) {
    setWeekStart((prev) => addDays(prev, delta * 7))
  }

  function goToday() {
    const now = startOfDay(new Date())
    setWeekStart(startOfWeek(now))
    setSelectedDay(now)
  }

  if (loading && rows.length === 0 && !error) return <LoadingState />
  if (error && rows.length === 0) {
    return (
      <ErrorState title="Plan unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Operation planning"
        subtitle="Week board for scheduled logistics work — pick a day for the agenda, open a request to reschedule."
      >
        <Select
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          options={[
            { value: '', label: 'All warehouses' },
            ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
          ]}
        />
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
            { value: 'DRAFT', label: 'Draft' },
            { value: 'VALIDATED', label: 'Validated' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'IN_PROGRESS', label: 'In progress' },
            { value: 'AWAITING_VALIDATION', label: 'Awaiting confirm' },
          ]}
        />
        <Link to="/logistics/requests/new">
          <Button type="button" className="gap-1.5">
            <Plus className="size-4" />
            New request
          </Button>
        </Link>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'This week', value: stats.weekTotal, hint: 'Scheduled in view' },
          { label: 'Today', value: stats.today, hint: 'Due to start today' },
          { label: 'Awaiting spawn', value: stats.awaitingSpawn, hint: 'Approved, tasks pending' },
          { label: 'High / urgent', value: stats.urgent, hint: 'Priority attention' },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-border bg-muted/30 px-4 py-3"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {s.label}
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums tracking-tight">
              {s.value}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button type="button" variant="secondary" onClick={() => goWeek(-1)} aria-label="Previous week">
            <ChevronLeft className="size-4" />
          </Button>
          <Button type="button" variant="secondary" onClick={() => goWeek(1)} aria-label="Next week">
            <ChevronRight className="size-4" />
          </Button>
          <Button type="button" variant="ghost" onClick={goToday} disabled={isCurrentWeek}>
            Today
          </Button>
          <p className="ml-2 font-display text-sm font-semibold tracking-tight text-foreground">
            {formatWeekRange(weekStart)}
          </p>
        </div>
        <Button type="button" variant="ghost" loading={loading} onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)]">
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
                  <span className="font-display text-lg font-semibold tabular-nums leading-none">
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
                    <p className="px-1 py-8 text-center text-[11px] text-muted-foreground/60">
                      —
                    </p>
                  ) : (
                    items.slice(0, 5).map((r) => <PlanEventCard key={r.id} r={r} compact />)
                  )}
                  {items.length > 5 ? (
                    <button
                      type="button"
                      className="w-full rounded-md px-1 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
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

        <aside className="flex min-h-[22rem] flex-col rounded-xl border border-border bg-background">
          <div className="border-b border-border px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Day agenda
            </p>
            <h2 className="mt-0.5 font-display text-base font-semibold tracking-tight">
              {formatDayLong(selectedDay)}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {selectedItems.length === 0
                ? 'No operations scheduled'
                : `${selectedItems.length} operation${selectedItems.length === 1 ? '' : 's'}`}
            </p>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {selectedItems.length === 0 ? (
              <div className="flex h-full min-h-[12rem] flex-col items-center justify-center gap-2 px-4 text-center">
                <CalendarClock className="size-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  Nothing on this day. Create a request with a scheduled start, or pick another day.
                </p>
                <Link to="/logistics/requests/new">
                  <Button type="button" variant="secondary" className="gap-1.5">
                    <Plus className="size-4" />
                    Schedule request
                  </Button>
                </Link>
              </div>
            ) : (
              selectedItems.map((r) => <PlanEventCard key={r.id} r={r} />)
            )}
          </div>

          {selectedItems.length > 0 ? (
            <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="size-3.5" />
                Open a request to reschedule or adjust crew.
              </span>
            </div>
          ) : null}
        </aside>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}{' '}
          <button type="button" className="underline" onClick={() => void load()}>
            Retry
          </button>
        </p>
      ) : null}
    </div>
  )
}
