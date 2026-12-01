import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { MapPin, Search, Warehouse } from 'lucide-react'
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
import { DataTable } from '@/shared/components/DataTable'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { LocationMapPicker, type MapPoint } from './LocationMapPicker'
import { reverseGeocode, searchPlaces, type GeocodeHit } from './tms.geocode'
import { tmsLocationsApi, type TmsLocation, type TmsLocationType } from './tms.api'
import { TmsPermissions } from './tms.permissions'

const TYPE_OPTIONS: { value: TmsLocationType; label: string }[] = [
  { value: 'WAREHOUSE', label: 'Warehouse' },
  { value: 'SITE', label: 'Company site' },
  { value: 'CUSTOMER', label: 'Customer' },
  { value: 'SUPPLIER', label: 'Supplier' },
  { value: 'OTHER', label: 'Other' },
]

function typeLabel(t: TmsLocationType) {
  return TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t
}

export function TmsLocationsPage() {
  const auth = useAuth()
  const toast = useToast()
  const [orgId, setOrgId] = useState('')
  const [rows, setRows] = useState<TmsLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const [name, setName] = useState('')
  const [locationType, setLocationType] = useState<TmsLocationType>('SITE')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [hits, setHits] = useState<GeocodeHit[]>([])
  const [searching, setSearching] = useState(false)
  const [point, setPoint] = useState<MapPoint | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [importing, setImporting] = useState(false)
  const searchAbort = useRef<AbortController | null>(null)
  const reverseAbort = useRef<AbortController | null>(null)
  const mapPanelRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      setRows(
        await tmsLocationsApi.list({
          organisationId: org.id,
          locationType: (typeFilter as TmsLocationType) || undefined,
          q: q.trim() || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load locations'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, typeFilter])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    searchAbort.current?.abort()
    if (searchQuery.trim().length < 3) {
      setHits([])
      setSearching(false)
      return
    }
    const ctrl = new AbortController()
    searchAbort.current = ctrl
    const timer = window.setTimeout(() => {
      setSearching(true)
      void searchPlaces(searchQuery, ctrl.signal)
        .then((list) => {
          if (!ctrl.signal.aborted) setHits(list)
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setHits([])
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setSearching(false)
        })
    }, 350)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [searchQuery])

  function applyHit(hit: GeocodeHit) {
    setSelectedId(null)
    setSearchQuery(hit.label)
    setHits([])
    setAddress(hit.address)
    setCity(hit.city)
    setCountry(hit.country)
    setPoint({ lat: hit.lat, lng: hit.lng })
    if (!name.trim()) {
      setName(hit.address || hit.city || hit.label.split(',')[0] || '')
    }
  }

  async function onMapPick(next: MapPoint) {
    setSelectedId(null)
    setPoint(next)
    reverseAbort.current?.abort()
    const ctrl = new AbortController()
    reverseAbort.current = ctrl
    try {
      const hit = await reverseGeocode(next.lat, next.lng, ctrl.signal)
      if (!hit || ctrl.signal.aborted) return
      setAddress(hit.address)
      setCity(hit.city)
      setCountry(hit.country)
      setSearchQuery(hit.label)
      if (!name.trim()) setName(hit.address || hit.city || 'New location')
    } catch {
      /* keep pin even if reverse geocode fails */
    }
  }

  function showLocationOnMap(row: TmsLocation) {
    setSelectedId(row.id)
    if (row.latitude == null || row.longitude == null) {
      toast.danger(`${row.code} has no map pin`)
      return
    }
    setPoint({ lat: Number(row.latitude), lng: Number(row.longitude) })
    setName(row.name)
    setLocationType(row.locationType)
    setAddress(row.address || '')
    setCity(row.city || '')
    setCountry(row.country || '')
    setSearchQuery([row.address, row.city, row.country].filter(Boolean).join(', '))
    setHits([])
    window.requestAnimationFrame(() => {
      mapPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  function resetForm() {
    setSelectedId(null)
    setName('')
    setLocationType('SITE')
    setAddress('')
    setCity('')
    setCountry('')
    setSearchQuery('')
    setHits([])
    setPoint(null)
  }

  const selected = rows.find((r) => r.id === selectedId) || null

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!orgId || !name.trim()) {
      toast.danger('Name is required')
      return
    }
    if (!point) {
      toast.danger('Pick a place on the map or choose an address suggestion')
      return
    }
    setSaving(true)
    try {
      const created = await tmsLocationsApi.create({
        organisationId: orgId,
        name: name.trim(),
        locationType,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        country: country.trim() || undefined,
        latitude: point.lat,
        longitude: point.lng,
      })
      toast.success(`Location ${created.code} created`)
      resetForm()
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  async function importWarehouses() {
    if (!orgId) return
    setImporting(true)
    try {
      const created = await tmsLocationsApi.importWarehouses(orgId)
      toast.success(
        created.length
          ? `Imported ${created.length} warehouse location${created.length === 1 ? '' : 's'}`
          : 'All warehouses already imported',
      )
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Import failed'))
    } finally {
      setImporting(false)
    }
  }

  async function deactivate(row: TmsLocation) {
    try {
      await tmsLocationsApi.update(row.id, { active: false })
      toast.success(`${row.code} deactivated`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update failed'))
    }
  }

  const columns = useMemo<ColumnDef<TmsLocation, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">{row.original.code}</span>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.name}</p>
            {row.original.address ? (
              <p className="truncate text-xs text-muted-foreground">{row.original.address}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'locationType',
        header: 'Type',
        cell: ({ row }) => (
          <Badge variant="secondary" className="text-[10px]">
            {typeLabel(row.original.locationType)}
          </Badge>
        ),
      },
      {
        id: 'place',
        header: 'City / Country',
        cell: ({ row }) => {
          const place = [row.original.city, row.original.country].filter(Boolean).join(', ')
          return <span className="text-sm text-muted-foreground">{place || '—'}</span>
        },
      },
      {
        id: 'pin',
        header: 'Map',
        cell: ({ row }) =>
          row.original.latitude != null && row.original.longitude != null ? (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
              <MapPin className="size-3.5" />
              Pinned
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">No pin</span>
          ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.active ? 'success' : 'outline'} className="text-[10px]">
            {row.original.active ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          row.original.active ? (
            <Can any={[TmsPermissions.FLEET_MANAGE]}>
              <Button
                type="button"
                variant="ghost"
                className="h-8 px-2 text-xs"
                onClick={(e) => {
                  e.stopPropagation()
                  void deactivate(row.original)
                }}
              >
                Deactivate
              </Button>
            </Can>
          ) : null,
      },
    ],
    [],
  )

  return (
    <section className="space-y-4">
      <PageHeader
        title="Transport locations"
        subtitle="Search an address or click the map. Codes like LOC-00001 are assigned automatically."
      >
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <Button
            type="button"
            variant="secondary"
            className="gap-1.5"
            loading={importing}
            onClick={() => void importWarehouses()}
          >
            <Warehouse className="size-4" />
            Import warehouses
          </Button>
        </Can>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <SectionCard title={selected ? `Selected · ${selected.code}` : 'Add location'}>
            <form className="space-y-3" onSubmit={create}>
              {selected ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    Showing pin for <span className="font-mono font-semibold text-foreground">{selected.code}</span>
                  </span>
                  <Button type="button" variant="ghost" className="h-7 px-2 text-xs" onClick={resetForm}>
                    New location
                  </Button>
                </div>
              ) : null}
              <Field label="Display name" required>
                <Input
                  value={name}
                  onChange={(e) => {
                    setSelectedId(null)
                    setName(e.target.value)
                  }}
                  placeholder="e.g. Casablanca Hub gate 2"
                />
              </Field>
              <Field label="Type">
                <Select
                  value={locationType}
                  onChange={(e) => {
                    setSelectedId(null)
                    setLocationType(e.target.value as TmsLocationType)
                  }}
                  options={TYPE_OPTIONS}
                />
              </Field>
              <Field label="Find address">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    value={searchQuery}
                    onChange={(e) => {
                      setSelectedId(null)
                      setSearchQuery(e.target.value)
                    }}
                    placeholder="Street, city, landmark…"
                    autoComplete="off"
                  />
                  {searching ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">Searching…</p>
                  ) : null}
                  {hits.length > 0 ? (
                    <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-border bg-background shadow-md">
                      {hits.map((hit) => (
                        <li key={hit.id}>
                          <button
                            type="button"
                            className="block w-full truncate px-3 py-2 text-left text-sm hover:bg-muted"
                            onClick={() => applyHit(hit)}
                          >
                            {hit.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Street / place">
                  <Input
                    value={address}
                    onChange={(e) => {
                      setSelectedId(null)
                      setAddress(e.target.value)
                    }}
                    placeholder="Filled from map or search"
                  />
                </Field>
                <Field label="City">
                  <Input
                    value={city}
                    onChange={(e) => {
                      setSelectedId(null)
                      setCity(e.target.value)
                    }}
                    placeholder="City"
                  />
                </Field>
              </div>
              <Field label="Country">
                <Input
                  value={country}
                  onChange={(e) => {
                    setSelectedId(null)
                    setCountry(e.target.value)
                  }}
                  placeholder="Country"
                />
              </Field>
              <p
                className={cn(
                  'text-xs',
                  point ? 'text-emerald-700' : 'text-muted-foreground',
                )}
              >
                {selected
                  ? 'Click another row to move the map, or New location to add one.'
                  : point
                    ? 'Map pin set — distance & ETA will use this point on trips.'
                    : 'Click the map or pick a suggestion to set the pin.'}
              </p>
              {!selected ? (
                <Button type="submit" disabled={saving || !point}>
                  {saving ? 'Saving…' : 'Create location'}
                </Button>
              ) : null}
            </form>
          </SectionCard>
        </Can>

        <div ref={mapPanelRef} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              {selected
                ? `${selected.code} · ${selected.name}`
                : 'Map pin'}
            </p>
            {selected?.latitude != null && selected.longitude != null ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <MapPin className="size-3" />
                {Number(selected.latitude).toFixed(5)}, {Number(selected.longitude).toFixed(5)}
              </span>
            ) : null}
          </div>
          <LocationMapPicker
            value={point}
            onChange={(p) => void onMapPick(p)}
            heightClassName="h-[22rem] lg:h-full min-h-[22rem]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search" className="min-w-[14rem] flex-1">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Code, name, city…"
          />
        </Field>
        <Field label="Type" className="w-44">
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[{ value: '', label: 'All types' }, ...TYPE_OPTIONS]}
          />
        </Field>
        <Button type="button" variant="secondary" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading…" />
      ) : error ? (
        <ErrorState message={error}>
          <Button variant="secondary" type="button" onClick={() => void load()}>
            Retry
          </Button>
        </ErrorState>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          emptyMessage="No locations yet"
          onRowClick={showLocationOnMap}
          getRowClassName={(row) =>
            row.id === selectedId ? 'bg-muted/60 hover:bg-muted/60' : undefined
          }
        />
      )}
    </section>
  )
}
