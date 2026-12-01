import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Pencil, Plus } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, Field, Input, LoadingState, PageHeader, Select } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import {
  tmsDriversApi,
  tmsLocationsApi,
  tmsModesApi,
  tmsTripsApi,
  tmsVehiclesApi,
  type TmsDriver,
  type TmsLocation,
  type TmsMode,
  type TmsTrip,
  type TmsVehicle,
} from './tms.api'
import {
  formatDateTime,
  formatDistanceKm,
  formatEtaMinutes,
  PRIORITY_BADGE_VARIANT,
  PRIORITY_LABEL,
  routeLabel,
  SERVICE_TYPE_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

export function TmsTripsListPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [rows, setRows] = useState<TmsTrip[]>([])
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [modes, setModes] = useState<TmsMode[]>([])
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [drivers, setDrivers] = useState<TmsDriver[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )
  const modeMap = useMemo(() => new Map(modes.map((m) => [m.id, m])), [modes])
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles])
  const driverMap = useMemo(() => new Map(drivers.map((d) => [d.id, d])), [drivers])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [trips, locs, mds, vehs, drvs] = await Promise.all([
        tmsTripsApi.list({
          organisationId: org.id,
          q: q.trim() || undefined,
          status: (status || undefined) as TmsTrip['status'] | undefined,
        }),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
        tmsModesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsVehiclesApi.list({ organisationId: org.id, activeOnly: true }),
        tmsDriversApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setRows(trips)
      setLocations(locs)
      setModes(mds)
      setVehicles(vehs)
      setDrivers(drvs)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load trips'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, status])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<TmsTrip, unknown>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">{row.original.number}</span>
        ),
      },
      {
        accessorKey: 'title',
        header: 'Trip',
        cell: ({ row }) => {
          const t = row.original
          const pri = t.priority ?? 'NORMAL'
          return (
            <div className="min-w-[10rem]">
              <p className="font-medium">{t.title || '—'}</p>
              <div className="mt-0.5 flex flex-wrap gap-1">
                <Badge variant={PRIORITY_BADGE_VARIANT[pri]} className="text-[10px]">
                  {PRIORITY_LABEL[pri]}
                </Badge>
                {t.externalReference ? (
                  <Badge variant="outline" className="text-[10px]">
                    {t.externalReference}
                  </Badge>
                ) : null}
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'serviceType',
        header: 'Service',
        cell: ({ row }) => {
          const s = row.original.serviceType ?? 'STANDARD'
          return (
            <Badge variant="secondary" className="text-[10px]">
              {SERVICE_TYPE_LABEL[s]}
            </Badge>
          )
        },
      },
      {
        id: 'route',
        header: 'Route',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {routeLabel(locMap, row.original.originLocationId, row.original.destLocationId)}
          </span>
        ),
      },
      {
        id: 'fleet',
        header: 'Fleet',
        cell: ({ row }) => {
          const t = row.original
          const mode = modeMap.get(t.modeId)
          const vehicle = t.vehicleId ? vehicleMap.get(t.vehicleId) : null
          const driver = t.driverId ? driverMap.get(t.driverId) : null
          return (
            <div className="text-xs text-muted-foreground">
              <p>{mode ? `${mode.code}` : '—'}</p>
              <p>{vehicle ? vehicle.plateNumber : 'No vehicle'}</p>
              <p>{driver ? driver.fullName : 'No driver'}</p>
            </div>
          )
        },
      },
      {
        id: 'schedule',
        header: 'Departure',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatDateTime(row.original.scheduledDeparture) || '—'}
          </span>
        ),
      },
      {
        id: 'metrics',
        header: 'Distance / ETA',
        cell: ({ row }) => {
          const t = row.original
          const dist = formatDistanceKm(t.distanceKm)
          const eta = formatEtaMinutes(t.etaMinutes)
          return (
            <div className="text-xs tabular-nums text-muted-foreground">
              <p>{dist || '—'}</p>
              <p>{eta || '—'}</p>
            </div>
          )
        },
      },
      {
        id: 'cargo',
        header: 'Cargo',
        cell: ({ row }) => {
          const t = row.original
          return (
            <div className="text-xs tabular-nums text-muted-foreground">
              <p>{t.shipmentIds?.length ?? 0} shp</p>
              <p>
                {t.totalWeightKg ?? 0} kg · {t.totalVolumeM3 ?? 0} m³
              </p>
            </div>
          )
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const t = row.original
          const canEdit = t.status === 'PLANNED' || t.status === 'ASSIGNED'
          return (
            <div className="flex justify-end gap-0.5">
              {canEdit ? (
                <Can any={[TmsPermissions.CREATE]}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-8 p-0"
                    title="Edit trip"
                    aria-label="Edit"
                    onClick={(e) => {
                      e.stopPropagation()
                      void navigate(`/tms/trips/${t.id}/edit`)
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                </Can>
              ) : null}
            </div>
          )
        },
      },
    ],
    [driverMap, locMap, modeMap, navigate, vehicleMap],
  )

  return (
    <section className="space-y-4">
      <PageHeader title="Trips" subtitle="Plan, assign and execute transport trips">
        <Can any={[TmsPermissions.CREATE]}>
          <Link to="/tms/trips/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-3.5" />
              New trip
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Trips">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Number, title…" />
          </Field>
          <Field label="Status" className="w-44">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'PLANNED', label: 'Planned' },
                { value: 'ASSIGNED', label: 'Assigned' },
                { value: 'LOADING', label: 'Loading' },
                { value: 'DISPATCHED', label: 'Dispatched' },
                { value: 'IN_TRANSIT', label: 'In transit' },
                { value: 'ARRIVED', label: 'Arrived' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </Field>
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
            emptyMessage="No trips yet"
            onRowClick={(row) => void navigate(`/tms/trips/${row.id}`)}
          />
        )}
      </SectionCard>
    </section>
  )
}
