import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { CheckCircle2, Pencil, Plus, XCircle } from 'lucide-react'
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
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import {
  tmsLocationsApi,
  tmsShipmentsApi,
  type TmsLocation,
  type TmsShipment,
} from './tms.api'
import { routeLabel, SERVICE_TYPE_LABEL } from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

export function TmsShipmentsListPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestIdFilter = searchParams.get('requestId') || ''
  const [rows, setRows] = useState<TmsShipment[]>([])
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )

  const newShipmentHref = requestIdFilter
    ? `/tms/shipments/new?requestId=${requestIdFilter}`
    : '/tms/shipments/new'

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [shipments, locs] = await Promise.all([
        tmsShipmentsApi.list({
          organisationId: org.id,
          q: q.trim() || undefined,
          status: (status || undefined) as TmsShipment['status'] | undefined,
          requestId: requestIdFilter || undefined,
        }),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setRows(shipments)
      setLocations(locs)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load shipments'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, status, requestIdFilter])

  useEffect(() => {
    void load()
  }, [load])

  const act = useCallback(
    async (shipmentId: string, fn: () => Promise<unknown>, ok: string) => {
      try {
        await fn()
        toast.success(ok)
        void load()
      } catch (err) {
        toast.danger(auth.problemMessage(err, 'Action failed'))
      }
    },
    [auth, load, toast],
  )

  const columns = useMemo<ColumnDef<TmsShipment, unknown>[]>(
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
        header: 'Shipment',
        cell: ({ row }) => (
          <div className="min-w-[10rem]">
            <p className="font-medium">{row.original.title || '—'}</p>
            {row.original.groupId ? (
              <Badge variant="outline" className="mt-0.5 text-[10px]">
                Grouped
              </Badge>
            ) : null}
          </div>
        ),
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
        id: 'capacity',
        header: 'Capacity',
        cell: ({ row }) => {
          const s = row.original
          return (
            <div className="text-xs tabular-nums text-muted-foreground">
              <p>{s.weightKg ?? 0} kg</p>
              <p>
                {s.volumeM3 ?? 0} m³ · {s.packageCount ?? 0} pkg
              </p>
            </div>
          )
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const s = row.original
          return (
            <div className="flex justify-end gap-0.5">
              {s.status === 'DRAFT' ? (
                <Can any={[TmsPermissions.CREATE]}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-8 p-0"
                    title="Edit draft"
                    aria-label="Edit"
                    onClick={(e) => {
                      e.stopPropagation()
                      void navigate(`/tms/shipments/${s.id}/edit`)
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-8 p-0 text-emerald-600"
                    title="Mark ready"
                    aria-label="Ready"
                    onClick={(e) => {
                      e.stopPropagation()
                      void act(s.id, () => tmsShipmentsApi.ready(s.id), 'Marked ready')
                    }}
                  >
                    <CheckCircle2 className="size-3.5" />
                  </Button>
                </Can>
              ) : null}
              <Can any={[TmsPermissions.CANCEL]}>
                {s.status !== 'CANCELLED' && s.status !== 'DELIVERED' ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-8 p-0 text-destructive hover:text-destructive"
                    title="Cancel"
                    aria-label="Cancel"
                    onClick={(e) => {
                      e.stopPropagation()
                      void act(s.id, () => tmsShipmentsApi.cancel(s.id), 'Cancelled')
                    }}
                  >
                    <XCircle className="size-3.5" />
                  </Button>
                ) : null}
              </Can>
            </div>
          )
        },
      },
    ],
    [act, locMap, navigate],
  )

  return (
    <section className="space-y-4">
      <PageHeader
        title="Shipments"
        subtitle="Executable loads derived from transport requests."
      >
        <Can any={[TmsPermissions.CREATE]}>
          <Link to={newShipmentHref}>
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              New shipment
            </Button>
          </Link>
        </Can>
      </PageHeader>

      {requestIdFilter ? (
        <p className="text-sm text-muted-foreground">
          Filtered by request <span className="font-mono text-xs">{requestIdFilter}</span>
        </p>
      ) : null}

      <SectionCard title="Shipments">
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
                { value: 'DRAFT', label: 'Draft' },
                { value: 'READY', label: 'Ready' },
                { value: 'GROUPED', label: 'Grouped' },
                { value: 'ASSIGNED', label: 'Assigned' },
                { value: 'IN_TRANSIT', label: 'In transit' },
                { value: 'DELIVERED', label: 'Delivered' },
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
            emptyMessage="No shipments yet"
            onRowClick={(row) => void navigate(`/tms/shipments/${row.id}`)}
          />
        )}
      </SectionCard>
    </section>
  )
}