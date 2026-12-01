import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Pencil, Plus, Power, Trash2 } from 'lucide-react'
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
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { tmsModesApi, type TmsMode, type TmsModeCategory } from './tms.api'
import { TmsPermissions } from './tms.permissions'

const CATEGORY_LABEL: Record<TmsModeCategory, string> = {
  LAND: 'Land',
  AIR: 'Air',
  SEA: 'Sea',
  RAIL: 'Rail',
  MULTIMODAL: 'Multimodal',
  OTHER: 'Other',
}

export function TmsModesPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [rows, setRows] = useState<TmsMode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setRows(
        await tmsModesApi.list({
          organisationId: org.id,
          activeOnly: activeOnly || undefined,
          q: q.trim() || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load modes'))
    } finally {
      setLoading(false)
    }
  }, [auth, activeOnly, q])

  useEffect(() => {
    void load()
  }, [load])

  async function deactivate(mode: TmsMode) {
    try {
      await tmsModesApi.update(mode.id, { active: false })
      toast.success(`${mode.code} deactivated`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update failed'))
    }
  }

  async function remove(mode: TmsMode) {
    if (mode.systemMode) {
      toast.danger('System modes cannot be deleted')
      return
    }
    try {
      await tmsModesApi.remove(mode.id)
      toast.success(`${mode.code} removed`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  const columns = useMemo<ColumnDef<TmsMode, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold">{row.original.code}</span>
            {row.original.systemMode ? (
              <Badge variant="outline" className="text-[10px]">
                System
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Mode',
        cell: ({ row }) => (
          <div className="min-w-[12rem]">
            <p className="font-medium">{row.original.name}</p>
            {row.original.description ? (
              <p className="line-clamp-1 text-xs text-muted-foreground">{row.original.description}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => (
          <Badge variant="secondary" className="text-[10px]">
            {CATEGORY_LABEL[row.original.category] ?? row.original.category}
          </Badge>
        ),
      },
      {
        id: 'speed',
        header: 'Speed',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm">
            {row.original.avgSpeedKmh ?? '—'}
            {row.original.maxSpeedKmh != null ? (
              <span className="text-muted-foreground"> / {row.original.maxSpeedKmh}</span>
            ) : null}{' '}
            <span className="text-xs text-muted-foreground">km/h</span>
          </span>
        ),
      },
      {
        id: 'cost',
        header: 'Cost',
        cell: ({ row }) => (
          <div className="text-xs tabular-nums text-muted-foreground">
            <p>{row.original.costPerKm ?? 0} / km</p>
            <p>{row.original.costPerHour ?? 0} / h</p>
          </div>
        ),
      },
      {
        id: 'ops',
        header: 'Ops',
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <p>
              Load {row.original.defaultLoadMinutes}m · Unload {row.original.defaultUnloadMinutes}m
            </p>
            <p>Buffer {row.original.transitBufferPct ?? 0}%</p>
          </div>
        ),
      },
      {
        id: 'flags',
        header: 'Capabilities',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.requiresDriver ? (
              <Badge variant="outline" className="text-[10px]">
                Driver
              </Badge>
            ) : null}
            {row.original.requiresVehicle ? (
              <Badge variant="outline" className="text-[10px]">
                Vehicle
              </Badge>
            ) : null}
            {row.original.hazmatAllowed ? (
              <Badge variant="warning" className="text-[10px]">
                Hazmat
              </Badge>
            ) : null}
            {row.original.refrigeratedCapable ? (
              <Badge variant="secondary" className="text-[10px]">
                Cold
              </Badge>
            ) : null}
          </div>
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
        cell: ({ row }) => (
          <Can any={[TmsPermissions.FLEET_MANAGE]}>
            <div className="flex justify-end gap-0.5">
              <Button
                type="button"
                variant="ghost"
                className="size-8 p-0"
                aria-label={`Edit ${row.original.code}`}
                title="Edit"
                onClick={(e) => {
                  e.stopPropagation()
                  void navigate(`/tms/modes/${row.original.id}/edit`)
                }}
              >
                <Pencil className="size-3.5" />
              </Button>
              {row.original.active ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="size-8 p-0"
                  aria-label={`Deactivate ${row.original.code}`}
                  title="Deactivate"
                  onClick={(e) => {
                    e.stopPropagation()
                    void deactivate(row.original)
                  }}
                >
                  <Power className="size-3.5" />
                </Button>
              ) : null}
              {!row.original.systemMode ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="size-8 p-0 text-destructive hover:text-destructive"
                  aria-label={`Delete ${row.original.code}`}
                  title="Delete"
                  onClick={(e) => {
                    e.stopPropagation()
                    void remove(row.original)
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              ) : null}
            </div>
          </Can>
        ),
      },
    ],
    [navigate],
  )

  return (
    <section className="space-y-4">
      <PageHeader
        title="Transport modes"
        subtitle="Configure speeds, costs, handling times and capabilities used for trip ETA and planning."
      >
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <Link to="/tms/modes/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              New mode
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Catalog">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Code, name, description…"
            />
          </Field>
          <div className="pb-2">
            <Checkbox checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)}>
              Active only
            </Checkbox>
          </div>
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
            emptyMessage="No transport modes"
            onRowClick={(row) => void navigate(`/tms/modes/${row.id}/edit`)}
          />
        )}
      </SectionCard>
    </section>
  )
}
