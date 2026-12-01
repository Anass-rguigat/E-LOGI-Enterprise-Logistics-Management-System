import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { CapacitySummary, Department, Employee, Warehouse } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  useToast,
} from '../../shared/ui'
import { departmentsApi, warehousesApi } from './warehouse.api'
import { warehouseStructureApi } from './location.api'
import { employeesApi } from '../hr/employees.api'
import { LocationPermissions } from './location.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { DataTable } from '@/shared/components/DataTable'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'
import { cn } from '@/lib/utils'

export function WarehouseDetailPage() {
  const { warehouseId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [departments, setDepartments] = useState<Department[]>([])
  const [staff, setStaff] = useState<Employee[]>([])
  const [capacity, setCapacity] = useState<CapacitySummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const canReadLocations = perms.has(LocationPermissions.READ)
  const canReadEmployees = perms.has('EMPLOYEE_READ')

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const [w, deps, cap, empPage] = await Promise.all([
          warehousesApi.get(warehouseId),
          departmentsApi.list(warehouseId, { size: 100 }),
          canReadLocations
            ? warehouseStructureApi.capacity(warehouseId).catch(() => null)
            : Promise.resolve(null),
          canReadEmployees
            ? employeesApi.list({ warehouseId, size: 100 }).catch(() => null)
            : Promise.resolve(null),
        ])
        setWarehouse(w)
        setDepartments(deps.content)
        setCapacity(cap)
        setStaff(empPage?.content ?? [])
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load warehouse'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [auth, canReadEmployees, canReadLocations, warehouseId],
  )

  useEffect(() => {
    void reload(false)
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload(true)
    }, [reload]),
  )

  async function confirmDelete() {
    setBusy(true)
    try {
      await warehousesApi.remove(warehouseId)
      toast.success('Warehouse deleted')
      void navigate('/warehouses')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteOpen(false)
    } finally {
      setBusy(false)
    }
  }

  const staffColumns = useMemo<ColumnDef<Employee, unknown>[]>(
    () => [
      {
        accessorKey: 'employeeNumber',
        header: 'Number',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
            {row.original.employeeNumber}
          </code>
        ),
      },
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.firstName} {row.original.lastName}
          </span>
        ),
      },
      {
        accessorKey: 'departmentName',
        header: 'Department',
        cell: ({ row }) => row.original.departmentName || '—',
      },
      {
        accessorKey: 'positionName',
        header: 'Position',
        cell: ({ row }) => row.original.positionName || '—',
      },
      {
        accessorKey: 'employmentStatus',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.employmentStatus} />,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/employees/${row.original.id}`}
              label={`View ${row.original.employeeNumber}`}
            />
          </TableActions>
        ),
      },
    ],
    [],
  )

  const deptColumns = useMemo<ColumnDef<Department, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.code}</code>
        ),
      },
      { accessorKey: 'name', header: 'Name' },
      {
        accessorKey: 'functionType',
        header: 'Function',
        cell: ({ row }) => <Badge variant="outline">{row.original.functionType}</Badge>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/departments/${row.original.id}`}
              label={`View ${row.original.code}`}
            />
            {perms.has('DEPARTMENT_UPDATE') ? (
              <TableEditAction
                to={`/departments/${row.original.id}/edit`}
                label={`Edit ${row.original.code}`}
              />
            ) : null}
          </TableActions>
        ),
      },
    ],
    [perms],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Warehouse unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!warehouse) return null

  const location = [
    warehouse.addressLine1,
    warehouse.city,
    warehouse.region,
    warehouse.postalCode,
    warehouse.countryCode,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="grid gap-6">
      <BackNav to="/warehouses" label="Warehouses" />

      <EntityHeader
        title={warehouse.name}
        description={<code className="text-xs">{warehouse.code}</code>}
        badges={
          <>
            <StatusBadge status={warehouse.status} />
            {warehouse.city ? <Badge variant="outline">{warehouse.city}</Badge> : null}
          </>
        }
        actions={
          <>
            {perms.has(LocationPermissions.READ) || perms.has(LocationPermissions.MANAGE) ? (
              <>
                <Link to={`/warehouses/${warehouse.id}/map`}>
                  <Button type="button" variant="secondary">
                    Floor map
                  </Button>
                </Link>
                <Link to={`/warehouses/${warehouse.id}/structure`}>
                  <Button type="button" variant="secondary">
                    Storage structure
                  </Button>
                </Link>
              </>
            ) : null}
            {perms.has('WAREHOUSE_UPDATE') ? (
              <Link to={`/warehouses/${warehouse.id}/edit`}>
                <Button type="button">Edit</Button>
              </Link>
            ) : null}
            {perms.has('WAREHOUSE_DELETE') ? (
              <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            ) : null}
          </>
        }
      />

      <SectionCard
        title="Storage structure"
        description="Zones → areas → aisles → racks → shelves → bins."
        headerAction={
          perms.has(LocationPermissions.READ) || perms.has(LocationPermissions.MANAGE) ? (
            <div className="flex flex-wrap gap-2">
              <Link to={`/warehouses/${warehouse.id}/map`}>
                <Button type="button" variant="secondary">
                  Floor map
                </Button>
              </Link>
              <Link to={`/warehouses/${warehouse.id}/structure`}>
                <Button type="button" variant="secondary">
                  Manage structure
                </Button>
              </Link>
            </div>
          ) : null
        }
      >
        <p className="text-sm text-muted-foreground">
          Define where stock lives in this warehouse. Locations get a full address
          (e.g. A-R01-S1-B01) and an auto barcode for scanning.
        </p>
      </SectionCard>

      <SectionCard title="Location">
        <DetailList
          items={[
            { label: 'Address', value: location || '—', fullWidth: true },
            { label: 'Latitude', value: warehouse.latitude ?? '—' },
            { label: 'Longitude', value: warehouse.longitude ?? '—' },
            { label: 'Timezone', value: warehouse.timezone },
          ]}
        />
      </SectionCard>

      <SectionCard title="Operations">
        <DetailList
          items={[
            { label: 'Area (m²)', value: warehouse.totalAreaSqm ?? '—' },
            { label: 'Capacity (m³)', value: warehouse.storageCapacityM3 ?? '—' },
            { label: 'Dock doors', value: warehouse.dockDoorCount ?? '—' },
            { label: 'Hours', value: warehouse.operatingHours || '—' },
            {
              label: 'Manager',
              value: warehouse.managerName
                ? `${warehouse.managerName}${
                    warehouse.managerEmployeeNumber
                      ? ` (${warehouse.managerEmployeeNumber})`
                      : ''
                  }`
                : '—',
            },
            { label: 'Contact', value: warehouse.contactName || '—' },
            { label: 'Email', value: warehouse.contactEmail || '—' },
            { label: 'Phone', value: warehouse.contactPhone || '—' },
            { label: 'Notes', value: warehouse.notes || '—', fullWidth: true },
          ]}
        />
      </SectionCard>

      {capacity ? (
        <SectionCard
          title="Capacity utilization"
          description="Live occupancy and configured location caps vs warehouse capacity."
          headerAction={
            perms.has(LocationPermissions.READ) ? (
              <Link to={`/warehouses/${warehouse.id}/structure`}>
                <Button type="button" variant="secondary">
                  Manage structure
                </Button>
              </Link>
            ) : null
          }
        >
          <DetailList
            items={[
              {
                label: 'Live volume utilization',
                value:
                  capacity.liveVolumeUtilizationPct != null
                    ? `${capacity.liveVolumeUtilizationPct}%`
                    : '—',
              },
              {
                label: 'Configured volume utilization',
                value:
                  capacity.volumeUtilizationPct != null
                    ? `${capacity.volumeUtilizationPct}%`
                    : '—',
              },
              {
                label: 'Used / configured volume',
                value: `${capacity.usedVolumeM3} / ${capacity.configuredVolumeM3} m³`,
              },
              {
                label: 'Used / configured weight',
                value: `${capacity.usedWeightKg} / ${capacity.configuredWeightKg} kg`,
              },
              {
                label: 'Used / configured qty',
                value: `${capacity.usedQty} / ${capacity.configuredQty}`,
              },
              {
                label: 'Locations with caps',
                value: `${capacity.locationsWithVolumeCap} vol · ${capacity.locationsWithWeightCap} wt · ${capacity.locationsWithQtyCap} qty`,
                fullWidth: true,
              },
            ]}
          />
          {capacity.alerts.length ? (
            <ul className="mt-3 grid gap-2">
              {capacity.alerts.map((alert) => (
                <li
                  key={alert.code}
                  className={cn(
                    'rounded-md border px-3 py-2 text-sm',
                    alert.severity === 'CRITICAL' &&
                      'border-destructive/40 bg-destructive/10 text-destructive',
                    alert.severity === 'WARN' &&
                      'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                    alert.severity === 'INFO' &&
                      'border-border bg-muted/40 text-muted-foreground',
                  )}
                >
                  <span className="font-medium">{alert.severity}</span>
                  <span className="mx-2 text-muted-foreground">·</span>
                  {alert.message}
                </li>
              ))}
            </ul>
          ) : null}
        </SectionCard>
      ) : null}

      {canReadEmployees ? (
        <SectionCard
          title="Staff"
          description="Employees assigned to this warehouse."
          headerAction={
            warehouse.managerName ? (
              <Badge variant="outline">Manager: {warehouse.managerName}</Badge>
            ) : null
          }
        >
          <DataTable
            columns={staffColumns}
            data={staff}
            emptyTitle="No employees"
            emptyMessage="Assign employees to this warehouse in HR."
          />
        </SectionCard>
      ) : null}

      <SectionCard
        title="Departments"
        description="Operational units inside this warehouse."
        headerAction={
          perms.has('DEPARTMENT_CREATE') ? (
            <Link to={`/warehouses/${warehouse.id}/departments/new`}>
              <Button type="button" variant="secondary">
                Add department
              </Button>
            </Link>
          ) : null
        }
      >
        <DataTable
          columns={deptColumns}
          data={departments}
          emptyTitle="No departments"
          emptyMessage="Add receiving, picking, shipping, or other departments."
        />
      </SectionCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete warehouse?"
        description="This fails if departments still exist. Soft-deletes the warehouse."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
