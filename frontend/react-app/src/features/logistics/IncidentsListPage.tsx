import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee, Warehouse } from '../../core/api/page.types'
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
import { warehousesApi } from '../warehouse/warehouse.api'
import { employeesApi } from '../hr/employees.api'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import {
  logisticsRequestsApi,
  type LogisticsIncident,
  type LogisticsIncidentSeverity,
  type LogisticsIncidentStatus,
} from './logistics.api'
import { LogisticsPermissions } from './logistics.permissions'
import { employeeLabel } from './logistics.helpers'

export function IncidentsListPage() {
  const auth = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<LogisticsIncident[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [status, setStatus] = useState<'' | LogisticsIncidentStatus>('')
  const [severity, setSeverity] = useState<'' | LogisticsIncidentSeverity>('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [assignFor, setAssignFor] = useState<string | null>(null)
  const [assignEmployeeId, setAssignEmployeeId] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, incidents, emps] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        logisticsRequestsApi.listIncidents({
          warehouseId: warehouseId || undefined,
          status: status || undefined,
          severity: severity || undefined,
          q: q.trim() || undefined,
        }),
        employeesApi.list({ size: 200, status: 'ACTIVE' }),
      ])
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      setRows(incidents)
      setEmployees(emps.content)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load incidents'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId, status, severity, q])

  useEffect(() => {
    void load()
  }, [load])

  async function act(incidentId: string, action: () => Promise<unknown>, ok: string) {
    setBusyId(incidentId)
    try {
      await action()
      toast.success(ok)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusyId(null)
    }
  }

  const columns = useMemo<ColumnDef<LogisticsIncident, unknown>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Incident',
        cell: ({ row }) => <span className="font-mono text-sm font-medium">{row.original.number}</span>,
      },
      {
        id: 'request',
        header: 'Request',
        cell: ({ row }) => (
          <Link
            className="font-mono text-sm underline-offset-2 hover:underline"
            to={`/logistics/requests/${row.original.requestId}`}
          >
            {row.original.requestNumber || row.original.requestId.slice(0, 8)}
          </Link>
        ),
      },
      { accessorKey: 'title', header: 'Title' },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => <StatusBadge status={row.original.severity} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'assignee',
        header: 'Assignee',
        cell: ({ row }) => {
          const emp = employees.find((e) => e.id === row.original.assigneeEmployeeId)
          return emp ? employeeLabel(emp) : '—'
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Opened',
        cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const i = row.original
          const busy = busyId === i.id
          if (i.status === 'RESOLVED') {
            return (
              <Link to={`/logistics/requests/${i.requestId}`}>
                <Button type="button" variant="secondary">
                  Open request
                </Button>
              </Link>
            )
          }
          return (
            <Can permission={LogisticsPermissions.INCIDENT}>
              <div className="flex flex-wrap gap-2">
                {assignFor === i.id ? (
                  <>
                    <Select
                      value={assignEmployeeId}
                      onChange={(e) => setAssignEmployeeId(e.target.value)}
                      options={[
                        { value: '', label: 'Select employee' },
                        ...employees.map((e) => ({
                          value: e.id,
                          label: employeeLabel(e),
                        })),
                      ]}
                    />
                    <Button
                      type="button"
                      loading={busy}
                      disabled={!assignEmployeeId}
                      onClick={() => {
                        void (async () => {
                          await act(
                            i.id,
                            () => logisticsRequestsApi.assignIncident(i.id, assignEmployeeId),
                            'Incident assigned',
                          )
                          setAssignFor(null)
                          setAssignEmployeeId('')
                        })()
                      }}
                    >
                      Save
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setAssignFor(null)
                        setAssignEmployeeId('')
                      }}
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      loading={busy}
                      onClick={() => {
                        setAssignFor(i.id)
                        setAssignEmployeeId(i.assigneeEmployeeId || '')
                      }}
                    >
                      Assign
                    </Button>
                    {i.status === 'OPEN' ? (
                      <Button
                        type="button"
                        variant="secondary"
                        loading={busy}
                        onClick={() =>
                          void act(
                            i.id,
                            () =>
                              logisticsRequestsApi.escalateIncident(
                                i.id,
                                'Escalated from incidents inbox',
                              ),
                            'Incident escalated',
                          )
                        }
                      >
                        Escalate
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      loading={busy}
                      onClick={() =>
                        void act(
                          i.id,
                          () =>
                            logisticsRequestsApi.resolveIncidentGlobal(
                              i.id,
                              'Resolved from incidents inbox',
                            ),
                          'Incident resolved',
                        )
                      }
                    >
                      Resolve
                    </Button>
                  </>
                )}
              </div>
            </Can>
          )
        },
      },
    ],
    [employees, busyId, assignFor, assignEmployeeId, auth, toast, load],
  )

  if (loading && rows.length === 0 && !error) return <LoadingState />
  if (error && rows.length === 0) {
    return (
      <ErrorState title="Incidents unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Incidents inbox"
        subtitle="Open and escalated logistics incidents across requests — assign, escalate, or resolve."
      >
        <Link to="/logistics/requests">
          <Button type="button" variant="secondary">
            Requests
          </Button>
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search" htmlFor="inc-q" className="min-w-[12rem] flex-1">
          <Input
            id="inc-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="LIN / LOR / title"
          />
        </Field>
        <Field label="Warehouse" htmlFor="inc-wh">
          <Select
            id="inc-wh"
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            options={[
              { value: '', label: 'All warehouses' },
              ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
            ]}
          />
        </Field>
        <Field label="Status" htmlFor="inc-status">
          <Select
            id="inc-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as '' | LogisticsIncidentStatus)}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'OPEN', label: 'Open' },
              { value: 'ESCALATED', label: 'Escalated' },
              { value: 'RESOLVED', label: 'Resolved' },
            ]}
          />
        </Field>
        <Field label="Severity" htmlFor="inc-sev">
          <Select
            id="inc-sev"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as '' | LogisticsIncidentSeverity)}
            options={[
              { value: '', label: 'All severities' },
              { value: 'LOW', label: 'Low' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'HIGH', label: 'High' },
              { value: 'CRITICAL', label: 'Critical' },
            ]}
          />
        </Field>
        <Button type="button" variant="secondary" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 opacity-60" />
          No incidents match these filters.
        </p>
      ) : (
        <DataTable columns={columns} data={rows} />
      )}
    </div>
  )
}
