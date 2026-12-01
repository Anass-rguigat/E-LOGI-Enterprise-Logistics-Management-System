import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  IdCard,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Trash2,
  UserRound,
  Users,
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
  tmsDriversApi,
  type TmsDriver,
  type TmsDriverOpsStatus,
  type TmsLicenseClass,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

const LICENSE_LABEL: Record<TmsLicenseClass, string> = {
  A: 'A',
  B: 'B',
  BE: 'BE',
  C: 'C',
  CE: 'CE',
  D: 'D',
  DE: 'DE',
  OTHER: 'Other',
}

const OPS_VARIANT: Record<
  TmsDriverOpsStatus,
  'success' | 'secondary' | 'warning' | 'outline' | 'destructive'
> = {
  AVAILABLE: 'success',
  ON_TRIP: 'secondary',
  OFF_DUTY: 'outline',
  SUSPENDED: 'warning',
  OUT_OF_SERVICE: 'destructive',
}

function daysUntil(date: string | null | undefined): number | null {
  if (!date) return null
  const t = Date.parse(date)
  if (!Number.isFinite(t)) return null
  return Math.ceil((t - Date.now()) / 86_400_000)
}

export function TmsDriversPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [rows, setRows] = useState<TmsDriver[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)

  const stats = useMemo(() => {
    const available = rows.filter((d) => d.operationalStatus === 'AVAILABLE' && d.active).length
    const onTrip = rows.filter((d) => d.operationalStatus === 'ON_TRIP').length
    const blocked = rows.filter((d) => d.availableForAssignment === false).length
    const licenseRisk = rows.filter((d) => {
      const days = daysUntil(d.licenseExpiry)
      return days != null && days <= 30
    }).length
    return { available, onTrip, blocked, licenseRisk, total: rows.length }
  }, [rows])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setRows(
        await tmsDriversApi.list({
          organisationId: org.id,
          activeOnly: activeOnly || undefined,
          q: q.trim() || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load drivers'))
    } finally {
      setLoading(false)
    }
  }, [auth, activeOnly, q])

  useEffect(() => {
    void load()
  }, [load])

  async function deactivate(row: TmsDriver) {
    try {
      await tmsDriversApi.update(row.id, {
        employeeId: row.employeeId,
        active: false,
        operationalStatus: 'OUT_OF_SERVICE',
      })
      toast.success(`${row.code} deactivated`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update failed'))
    }
  }

  async function remove(row: TmsDriver) {
    try {
      await tmsDriversApi.remove(row.id)
      toast.success(`${row.code} removed`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  const columns = useMemo<ColumnDef<TmsDriver, unknown>[]>(
    () => [
      {
        id: 'profile',
        header: 'Driver profile',
        cell: ({ row }) => {
          const d = row.original
          return (
            <div className="flex min-w-[14rem] items-start gap-3">
              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50">
                <UserRound className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">{d.code}</span>
                  {d.employeeNumber ? (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {d.employeeNumber}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 truncate font-medium">{d.fullName || '—'}</p>
                <p className="truncate text-xs text-muted-foreground">{d.phone || d.email || '—'}</p>
              </div>
            </div>
          )
        },
      },
      {
        id: 'license',
        header: 'License',
        cell: ({ row }) => {
          const d = row.original
          const days = daysUntil(d.licenseExpiry)
          const tone =
            days == null ? 'outline' : days < 0 ? 'destructive' : days <= 30 ? 'warning' : 'success'
          return (
            <div className="space-y-1 text-xs">
              <p className="flex items-center gap-1.5 font-medium">
                <IdCard className="size-3.5 text-muted-foreground" />
                {LICENSE_LABEL[d.licenseClass] ?? d.licenseClass}
                <span className="font-mono text-muted-foreground">{d.licenseNo || '—'}</span>
              </p>
              <Badge variant={tone}>
                {days == null ? 'No expiry' : days < 0 ? 'Expired' : days <= 30 ? `${days}d left` : 'Valid'}
              </Badge>
            </div>
          )
        },
      },
      {
        id: 'hours',
        header: 'Working hours',
        cell: ({ row }) => (
          <div className="space-y-0.5 text-xs tabular-nums text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <Clock3 className="size-3.5" />
              {row.original.maxDailyHours ?? 9}h / day
            </p>
            <p>{row.original.maxWeeklyHours ?? 56}h / week · rest {row.original.restHoursMin ?? 11}h</p>
          </div>
        ),
      },
      {
        id: 'availability',
        header: 'Availability',
        cell: ({ row }) => {
          const d = row.original
          const ops = d.operationalStatus ?? 'AVAILABLE'
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge variant={OPS_VARIANT[ops] ?? 'outline'}>{ops.replaceAll('_', ' ')}</Badge>
              {d.availableForAssignment ? (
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
                <DropdownMenuItem onClick={() => void navigate(`/tms/drivers/${row.original.id}`)}>
                  Open
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void navigate(`/tms/drivers/${row.original.id}/edit`)}>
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
    [navigate],
  )

  return (
    <section className="space-y-5">
      <PageHeader
        title="Driver management"
        subtitle="Profiles, licenses, availability, working hours and trip assignment readiness."
      >
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <Link to="/tms/drivers/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              New driver
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Available" value={stats.available} hint={`${stats.total} in roster`} icon={CheckCircle2} />
        <KpiCard label="On trip" value={stats.onTrip} hint="Currently assigned" icon={Users} />
        <KpiCard label="Not assignable" value={stats.blocked} hint="Status or compliance" icon={AlertTriangle} />
        <KpiCard label="License risk" value={stats.licenseRisk} hint="Expired or ≤30 days" icon={IdCard} />
      </div>

      <SectionCard
        title="Driver roster"
        description="License category, expiration, availability and working-hour limits at a glance."
      >
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[16rem] flex-1">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, code, license, phone…"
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
          <LoadingState label="Loading drivers…" />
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
            emptyMessage="No drivers in the roster yet"
            onRowClick={(row) => void navigate(`/tms/drivers/${row.id}`)}
          />
        )}
      </SectionCard>
    </section>
  )
}
