import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Box,
  MapPinned,
  Package,
  PackageCheck,
  PackageOpen,
  ShieldAlert,
  Truck,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import type {
  StructureLayout,
  StructureLayoutZone,
  Warehouse,
} from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../../shared/ui'
import { warehousesApi } from './warehouse.api'
import { warehouseStructureApi } from './location.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type FlowLane = {
  id: string
  title: string
  hint: string
  types: string[]
  icon: typeof Truck
  accent: string
}

const LANES: FlowLane[] = [
  {
    id: 'inbound',
    title: 'Inbound',
    hint: 'Goods arrive here',
    types: ['RECEIVING', 'RETURNS', 'STAGING'],
    icon: Truck,
    accent: 'from-sky-500/25 to-sky-500/5 border-sky-600/40',
  },
  {
    id: 'storage',
    title: 'Storage & pick',
    hint: 'Hold and pick stock',
    types: ['STORAGE', 'PICKING', 'COLD', 'HAZMAT'],
    icon: Package,
    accent: 'from-amber-500/20 to-stone-400/10 border-amber-700/35',
  },
  {
    id: 'outbound',
    title: 'Pack & ship',
    hint: 'Prepare and leave',
    types: ['PACKING', 'SHIPPING'],
    icon: PackageCheck,
    accent: 'from-emerald-500/20 to-emerald-500/5 border-emerald-700/40',
  },
  {
    id: 'special',
    title: 'Special',
    hint: 'Hold / isolate',
    types: ['TRANSIT', 'QUARANTINE', 'DAMAGED', 'OTHER'],
    icon: ShieldAlert,
    accent: 'from-rose-500/15 to-yellow-500/10 border-rose-700/30',
  },
]

const ZONE_TONE: Record<string, string> = {
  RECEIVING: 'bg-sky-500/15 text-sky-950 border-sky-600/40',
  STAGING: 'bg-cyan-500/10 text-cyan-950 border-cyan-700/35',
  RETURNS: 'bg-teal-500/10 text-teal-950 border-teal-700/35',
  STORAGE: 'bg-stone-400/20 text-stone-900 border-stone-500/40',
  PICKING: 'bg-amber-500/15 text-amber-950 border-amber-700/40',
  PACKING: 'bg-orange-500/15 text-orange-950 border-orange-700/40',
  SHIPPING: 'bg-emerald-500/15 text-emerald-950 border-emerald-700/40',
  COLD: 'bg-blue-600/10 text-blue-950 border-blue-800/35',
  HAZMAT: 'bg-red-500/10 text-red-950 border-red-700/40',
  DAMAGED: 'bg-rose-500/15 text-rose-950 border-rose-800/40',
  QUARANTINE: 'bg-yellow-500/15 text-yellow-950 border-yellow-700/40',
  TRANSIT: 'bg-slate-500/15 text-slate-950 border-slate-600/40',
  OTHER: 'bg-muted text-foreground border-border',
}

function zoneInLane(zone: StructureLayoutZone, lane: FlowLane) {
  return lane.types.includes(zone.zoneType)
}

export function WarehouseMapPage() {
  const { warehouseId = '' } = useParams()
  const auth = useAuth()

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [layout, setLayout] = useState<StructureLayout | null>(null)
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [w, lay] = await Promise.all([
        warehousesApi.get(warehouseId),
        warehouseStructureApi.layout(warehouseId),
      ])
      setWarehouse(w)
      setLayout(lay)
      setSelectedZoneId((prev) => prev ?? lay.zones[0]?.id ?? null)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load floor map'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void reload()
  }, [reload])

  const selected = useMemo(
    () => layout?.zones.find((z) => z.id === selectedZoneId) ?? null,
    [layout, selectedZoneId],
  )

  const totals = useMemo(() => {
    const zones = layout?.zones ?? []
    return {
      zones: zones.length,
      locations: zones.reduce((s, z) => s + (z.locationCount || 0), 0),
      racks: zones.reduce((s, z) => s + (z.rackCount || 0), 0),
    }
  }, [layout])

  if (loading) return <LoadingState />
  if (error || !warehouse || !layout) {
    return (
      <ErrorState title="Floor map unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void reload()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to={`/warehouses/${warehouse.id}`} label={warehouse.name} />
      <PageHeader
        title="Warehouse map"
        subtitle={`${warehouse.code} — click a zone to inspect bins and racks. No coordinates to learn.`}
      >
        <Link to={`/warehouses/${warehouse.id}/structure`}>
          <Button type="button" variant="secondary">
            Edit structure
          </Button>
        </Link>
      </PageHeader>

      <div className="grid gap-3 rounded-2xl border border-border bg-gradient-to-br from-[#eef3f0] via-[#f7f4ee] to-[#e8eef5] p-4 sm:grid-cols-3">
        <HowStep
          n={1}
          title="Follow the flow"
          text="Inbound → storage & pick → pack & ship. Special holds sit apart."
        />
        <HowStep
          n={2}
          title="Click a zone"
          text="Select any zone card to see areas, aisles, racks and bin counts."
        />
        <HowStep
          n={3}
          title="Change structure"
          text="Add or rename bins from Edit structure — the map updates automatically."
        />
      </div>

      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
        <Stat icon={MapPinned} label="Zones" value={totals.zones} />
        <Stat icon={Box} label="Racks" value={totals.racks} />
        <Stat icon={PackageOpen} label="Bins" value={totals.locations} />
      </div>

      {!layout.zones.length ? (
        <SectionCard title="No zones yet">
          <p className="text-sm text-muted-foreground">
            Create receiving, storage and shipping zones first, then return here.
          </p>
          <Link to={`/warehouses/${warehouse.id}/structure`} className="mt-3 inline-block">
            <Button type="button">Open structure</Button>
          </Link>
        </SectionCard>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-[radial-gradient(ellipse_at_top,#dfe8e4_0%,#cfd8dc_55%,#b8c4c9_100%)] p-3 sm:p-5">
          <div className="mb-4 flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-stone-700/80">
            <span>Goods in</span>
            <ArrowRight className="size-3.5 opacity-60" />
            <span className="rounded-full bg-background/70 px-2.5 py-1 text-foreground shadow-sm">
              {warehouse.name}
            </span>
            <ArrowRight className="size-3.5 opacity-60" />
            <span>Goods out</span>
          </div>

          <div className="grid gap-3 lg:grid-cols-4">
            {LANES.map((lane, laneIdx) => {
              const zones = layout.zones.filter((z) => zoneInLane(z, lane))
              const Icon = lane.icon
              return (
                <div key={lane.id} className="relative flex min-h-[220px] flex-col">
                  {laneIdx < LANES.length - 1 ? (
                    <ArrowRight
                      className="pointer-events-none absolute -right-2 top-8 z-10 hidden size-4 text-stone-600/50 lg:block"
                      aria-hidden
                    />
                  ) : null}
                  <div
                    className={cn(
                      'mb-2 flex items-center gap-2 rounded-xl border bg-gradient-to-b px-3 py-2',
                      lane.accent,
                    )}
                  >
                    <Icon className="size-4 shrink-0 opacity-80" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold leading-tight">{lane.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{lane.hint}</p>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    {zones.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-stone-500/30 bg-background/40 px-3 py-6 text-center text-xs text-muted-foreground">
                        No zones in this stage
                      </p>
                    ) : (
                      zones.map((zone) => (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => setSelectedZoneId(zone.id)}
                          className={cn(
                            'rounded-xl border px-3 py-2.5 text-left shadow-sm transition',
                            'hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30',
                            ZONE_TONE[zone.zoneType] ?? ZONE_TONE.OTHER,
                            selectedZoneId === zone.id && 'ring-2 ring-foreground/40',
                            !zone.active && 'opacity-55',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <code className="text-[10px] font-semibold opacity-75">{zone.code}</code>
                            <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                              {zone.zoneType}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm font-semibold leading-snug">{zone.name}</p>
                          <p className="mt-1.5 text-[11px] opacity-75">
                            {zone.areaCount} areas · {zone.rackCount} racks · {zone.locationCount} bins
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {selected ? (
        <SectionCard
          title={`${selected.code} · ${selected.name}`}
          description={`${selected.zoneType} — click Edit structure to add aisles, racks or bins in this zone.`}
          headerAction={
            <Badge variant="outline">{selected.active ? 'Active' : 'Inactive'}</Badge>
          }
        >
          <div className="mb-4 grid gap-2 sm:grid-cols-4">
            <MiniKpi label="Areas" value={selected.areaCount} />
            <MiniKpi label="Aisles" value={selected.aisleCount} />
            <MiniKpi label="Racks" value={selected.rackCount} />
            <MiniKpi label="Bins" value={selected.locationCount} />
          </div>
          {selected.areas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This zone has no areas yet. Open structure to add the first area.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {selected.areas.map((area) => (
                <div
                  key={area.id}
                  className="rounded-xl border border-border bg-card/80 p-3"
                >
                  <p className="font-medium">
                    <code className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs">
                      {area.code}
                    </code>
                    {area.name}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {area.aisleCount} aisles · {area.rackCount} racks · {area.locationCount} bins
                  </p>
                  <div className="mt-3 grid gap-2">
                    {area.aisles.map((aisle) => (
                      <div
                        key={aisle.id}
                        className="rounded-lg border border-dashed border-border/80 px-2.5 py-2"
                      >
                        <p className="text-sm font-medium">
                          {aisle.code}{' '}
                          <span className="font-normal text-muted-foreground">{aisle.name}</span>
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {aisle.racks.map((rack) => (
                            <span
                              key={rack.id}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs"
                            >
                              <span className="font-medium">{rack.code}</span>
                              <span className="text-muted-foreground">
                                {rack.shelfCount}S / {rack.locationCount}B
                              </span>
                            </span>
                          ))}
                          {!aisle.racks.length ? (
                            <span className="text-xs text-muted-foreground">No racks</span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4">
            <Link to={`/warehouses/${warehouse.id}/structure`}>
              <Button type="button" variant="secondary">
                Manage this structure
              </Button>
            </Link>
          </div>
        </SectionCard>
      ) : null}
    </div>
  )
}

function HowStep({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
        {n}
      </span>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{text}</p>
      </div>
    </div>
  )
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Box
  label: string
  value: number
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1">
      <Icon className="size-3.5 opacity-70" />
      <span className="font-medium text-foreground">{value}</span>
      <span>{label}</span>
    </span>
  )
}

function MiniKpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  )
}
