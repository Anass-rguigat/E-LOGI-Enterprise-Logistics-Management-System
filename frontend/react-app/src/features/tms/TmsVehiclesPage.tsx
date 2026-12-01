import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import {
  AlertTriangle,
  CheckCircle2,
  Fuel,
  Gauge,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  Checkbox,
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
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import {
  tmsModesApi,
  tmsVehiclesApi,
  type TmsMode,
  type TmsVehicle,
  type TmsVehicleOpsStatus,
  type TmsVehicleType,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

const TYPE_LABEL: Record<TmsVehicleType, string> = {
  TRUCK: 'Truck',
  VAN: 'Van',
  TRAILER: 'Trailer',
  REEFER: 'Reefer',
  TANKER: 'Tanker',
  PICKUP: 'Pickup',
  OTHER: 'Other',
}

const OPS_VARIANT: Record<
  TmsVehicleOpsStatus,
  'success' | 'secondary' | 'warning' | 'outline'
> = {
  AVAILABLE: 'success',
  IN_USE: 'secondary',
  MAINTENANCE: 'warning',
  OUT_OF_SERVICE: 'outline',
}

function complianceDays(v: TmsVehicle): number | null {
  const soonest = [v.insuranceExpiry, v.registrationExpiry, v.technicalInspectionExpiry]
    .filter(Boolean)
    .sort()[0] as string | undefined
  if (!soonest) return null
  return Math.ceil((new Date(soonest).getTime() - Date.now()) / 86_400_000)
}

export function TmsVehiclesPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [rows, setRows] = useState<TmsVehicle[]>([])
  const [modes, setModes] = useState<TmsMode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [modeId, setModeId] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)

  const modeName = useMemo(() => {
    const map = new Map(modes.map((m) => [m.id, m.name]))
    return (id: string) => map.get(id) || '—'
  }, [modes])

  const stats = useMemo(() => {
    const available = rows.filter((v) => v.operationalStatus === 'AVAILABLE' && v.active).length
    const inUse = rows.filter((v) => v.operationalStatus === 'IN_USE').length
    const maintenance = rows.filter((v) => v.operationalStatus === 'MAINTENANCE').length
    const complianceRisk = rows.filter((v) => {
      const d = complianceDays(v)
      return d != null && d <= 30
    }).length
    return { available, inUse, maintenance, complianceRisk, total: rows.length }
  }, [rows])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [vehicles, modeList] = await Promise.all([
        tmsVehiclesApi.list({
          organisationId: org.id,
          activeOnly: activeOnly || undefined,
          modeId: modeId || undefined,
          q: q.trim() || undefined,
        }),
        tmsModesApi.list({ organisationId: org.id }),
      ])
      setRows(vehicles)
      setModes(modeList)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load vehicles'))
    } finally {
      setLoading(false)
    }
  }, [auth, activeOnly, modeId, q])

  useEffect(() => {
    void load()
  }, [load])

  async function deactivate(row: TmsVehicle) {
    try {
      await tmsVehiclesApi.update(row.id, {
        plateNumber: row.plateNumber,
        modeId: row.modeId,
        active: false,
        operationalStatus: 'OUT_OF_SERVICE',
      })
      toast.success(`${row.code} deactivated`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update failed'))
    }
  }

  async function remove(row: TmsVehicle) {
    try {
      await tmsVehiclesApi.remove(row.id)
      toast.success(`${row.code} removed`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  const columns = useMemo<ColumnDef<TmsVehicle, unknown>[]>(
    () => [
      {
        id: 'vehicle',
        header: 'Vehicle',
        cell: ({ row }) => {
          const v = row.original
          return (
            <div className="flex min-w-[14rem] items-start gap-3">
              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50">
                <Truck className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">{v.code}</span>
                  <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-xs font-bold tracking-wider">
                    {v.plateNumber}
                  </span>
                </div>
                <p className="mt-0.5 truncate font-medium">{v.name || '—'}</p>
                <p className="text-xs text-muted-foreground">
                  {[v.make, v.model, v.modelYear].filter(Boolean).join(' ') ||
                    TYPE_LABEL[v.vehicleType ?? 'OTHER']}
                </p>
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'vehicleType',
        header: 'Type',
        cell: ({ row }) => {
          const type = row.original.vehicleType ?? 'OTHER'
          return <Badge variant="secondary">{TYPE_LABEL[type] ?? type}</Badge>
        },
      },
      {
        id: 'capacity',
        header: 'Capacity',
        cell: ({ row }) => {
          const v = row.original
          return (
            <div className="space-y-0.5 text-xs tabular-nums">
              <p className="font-medium text-foreground">{v.maxWeightKg ?? 0} kg · {v.maxVolumeM3 ?? 0} m³</p>
              <p className="text-muted-foreground">
                {v.maxPallets ?? 0} pal · {v.lengthM ?? 0}×{v.widthM ?? 0}×{v.heightM ?? 0} m
              </p>
            </div>
          )
        },
      },
      {
        id: 'fuel',
        header: 'Fuel / km',
        cell: ({ row }) => (
          <div className="space-y-0.5 text-xs">
            <p className="flex items-center gap-1.5 font-medium">
              <Fuel className="size-3.5 text-muted-foreground" />
              {row.original.fuelType}
            </p>
            <p className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
              <Gauge className="size-3.5" />
              {row.original.odometerKm ?? 0} km
            </p>
          </div>
        ),
      },
      {
        id: 'mode',
        header: 'Mode',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{modeName(row.original.modeId)}</span>
        ),
      },
      {
        id: 'compliance',
        header: 'Compliance',
        cell: ({ row }) => {
          const days = complianceDays(row.original)
          if (days == null) {
            return <span className="text-xs text-muted-foreground">No dates</span>
          }
          const variant = days < 0 ? 'destructive' : days <= 30 ? 'warning' : 'success'
          return (
            <Badge variant={variant}>
              {days < 0 ? 'Expired' : days <= 30 ? `${days}d left` : 'Valid'}
            </Badge>
          )
        },
      },
      {
        id: 'availability',
        header: 'Availability',
        cell: ({ row }) => {
          const v = row.original
          const ops = v.operationalStatus ?? 'AVAILABLE'
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge variant={OPS_VARIANT[ops] ?? 'outline'}>{ops.replaceAll('_', ' ')}</Badge>
              {!v.active ? (
                <Badge variant="outline">Inactive</Badge>
              ) : v.availableForAssignment ? (
                <Badge variant="success">Assignable</Badge>
              ) : (
                <Badge variant="warning">Blocked</Badge>
              )}
            </div>
          )
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Can any={[TmsPermissions.FLEET_MANAGE]}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <ShadcnButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Actions for ${row.original.code}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="size-4" />
                </ShadcnButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem onClick={() => void navigate(`/tms/vehicles/${row.original.id}`)}>
                  Open
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void navigate(`/tms/vehicles/${row.original.id}/edit`)}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                {row.original.active ? (
                  <DropdownMenuItem onClick={() => void deactivate(row.original)}>
                    <Power className="size-4" />
                    Deactivate
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => void remove(row.original)}
                >
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </Can>
        ),
      },
    ],
    [modeName, navigate],
  )

  return (
    <section className="space-y-5">
      <PageHeader
        title="Vehicle management"
        subtitle="Registry, capacity, compliance and assignment readiness for the fleet."
      >
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <Link to="/tms/vehicles/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              New vehicle
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Available" value={stats.available} hint={`${stats.total} in registry`} icon={CheckCircle2} />
        <KpiCard label="In use" value={stats.inUse} hint="On active trips" icon={Truck} />
        <KpiCard label="Maintenance" value={stats.maintenance} hint="Not dispatchable" icon={Wrench} />
        <KpiCard
          label="Compliance risk"
          value={stats.complianceRisk}
          hint="Expired or ≤30 days"
          icon={AlertTriangle}
        />
      </div>

      <SectionCard
        title="Fleet registry"
        description="Registration number, type, capacity, fuel, mileage, status and compliance at a glance."
      >
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[16rem] flex-1">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Code, plate, make, VIN…"
            />
          </Field>
          <Field label="Transport mode" className="w-52">
            <Select
              value={modeId}
              onChange={(e) => setModeId(e.target.value)}
              options={[
                { value: '', label: 'All modes' },
                ...modes.map((m) => ({ value: m.id, label: m.name })),
              ]}
            />
          </Field>
          <div className="pb-2">
            <Checkbox checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)}>
              Active only
            </Checkbox>
          </div>
        </div>

        <Separator className="my-1" />

        {loading ? (
          <LoadingState label="Loading fleet…" />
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
            emptyMessage="No vehicles in the registry yet"
            onRowClick={(row) => void navigate(`/tms/vehicles/${row.id}`)}
          />
        )}
      </SectionCard>
    </section>
  )
}
