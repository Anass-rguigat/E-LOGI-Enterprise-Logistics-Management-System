import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, CheckCircle2, Wrench } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi, warehousesApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { KpiCard } from '@/shared/components/KpiCard'
import { Badge } from '@/components/ui/badge'
import {
  equipmentApi,
  type EquipmentCategory,
  type EquipmentStatus,
  type WarehouseEquipment,
} from './equipment.api'
import { EquipmentPermissions } from './equipment.permissions'

const CATEGORIES: EquipmentCategory[] = [
  'FORKLIFT',
  'PALLET_TRUCK',
  'ELECTRIC_PALLET_TRUCK',
  'HAND_TRUCK',
  'BARCODE_SCANNER',
  'HANDHELD_TERMINAL',
  'WAREHOUSE_PRINTER',
  'LOADING_EQUIPMENT',
  'SAFETY_EQUIPMENT',
  'OTHER',
]

export function EquipmentListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<WarehouseEquipment[]>([])
  const [warehouses, setWarehouses] = useState<{ id: string; name: string }[]>([])
  const [q, setQ] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const whLabel = useMemo(() => {
    const map = new Map(warehouses.map((w) => [w.id, w.name]))
    return (id: string) => map.get(id) || id.slice(0, 8)
  }, [warehouses])

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.active)
    const today = new Date().toISOString().slice(0, 10)
    const alerts = active.filter(
      (r) =>
        (r.nextInspectionAt && r.nextInspectionAt <= today) ||
        r.status === 'MAINTENANCE' ||
        r.status === 'OUT_OF_SERVICE',
    ).length
    return {
      available: active.filter((r) => r.status === 'AVAILABLE').length,
      inUse: active.filter((r) => r.status === 'IN_USE').length,
      maintenance: active.filter((r) => r.status === 'MAINTENANCE').length,
      alerts,
    }
  }, [rows])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [list, whs] = await Promise.all([
        equipmentApi.list({
          organisationId: org.id,
          warehouseId: warehouseId || undefined,
          category: (category || undefined) as EquipmentCategory | undefined,
          status: (status || undefined) as EquipmentStatus | undefined,
          activeOnly: true,
          q: q || undefined,
        }),
        warehousesApi.list({ size: 200, status: 'ACTIVE' }).then((p) => p.content),
      ])
      setRows(list)
      setWarehouses(whs.map((w) => ({ id: w.id, name: w.name })))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load equipment'))
    } finally {
      setLoading(false)
    }
  }, [auth, category, q, status, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<WarehouseEquipment>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <Link className="underline" to={`/equipment/${row.original.id}`}>
            {row.original.code}
          </Link>
        ),
      },
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'category', header: 'Category' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <Badge variant="secondary">{row.original.status.replaceAll('_', ' ')}</Badge>,
      },
      {
        id: 'warehouse',
        header: 'Warehouse',
        cell: ({ row }) => whLabel(row.original.warehouseId),
      },
      {
        accessorKey: 'hourMeter',
        header: 'Hour meter',
        cell: ({ row }) => row.original.hourMeter?.toLocaleString() ?? '—',
      },
    ],
    [whLabel],
  )

  if (loading) return <LoadingState label="Loading equipment…" />
  if (error) {
    return (
      <ErrorState title="Equipment unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Warehouse equipment"
        subtitle="Forklifts, scanners, printers and other warehouse assets."
      >
        <Can permission={EquipmentPermissions.MAINTAIN}>
          <Link to="/equipment/maintenance">
            <Button type="button" variant="secondary">
              Maintenance
            </Button>
          </Link>
        </Can>
        <Can permission={EquipmentPermissions.CREATE}>
          <Link to="/equipment/new">
            <Button type="button">Register equipment</Button>
          </Link>
        </Can>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Available" value={stats.available} icon={CheckCircle2} />
        <KpiCard label="In use" value={stats.inUse} icon={Wrench} />
        <KpiCard label="In maintenance" value={stats.maintenance} icon={Wrench} />
        <KpiCard label="Alerts" value={stats.alerts} icon={AlertTriangle} />
      </div>

      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search code, name, serial…"
        isFiltered={Boolean(q.trim() || warehouseId || category || status)}
        onReset={() => {
          setQ('')
          setWarehouseId('')
          setCategory('')
          setStatus('')
        }}
      >
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          aria-label="Warehouse"
        >
          <option value="">All warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Category"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Status"
        >
          <option value="">All statuses</option>
          {['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'].map((s) => (
            <option key={s} value={s}>
              {s.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </FilterToolbar>

      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No equipment"
        emptyMessage="Register warehouse equipment to track assignments and maintenance."
      />
    </div>
  )
}