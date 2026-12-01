import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Eye, Pencil, Plus } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, Field, Input, LoadingState, PageHeader, Select } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import {
  tmsLocationsApi,
  tmsRequestsApi,
  type TmsLocation,
  type TmsPriority,
  type TmsTransportRequest,
} from './tms.api'
import {
  PRIORITY_BADGE_VARIANT,
  PRIORITY_LABEL,
  routeLabel,
  SERVICE_TYPE_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

export function TmsRequestsListPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [rows, setRows] = useState<TmsTransportRequest[]>([])
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [requests, locs] = await Promise.all([
        tmsRequestsApi.list({
          organisationId: org.id,
          q: q.trim() || undefined,
          status: (status || undefined) as TmsTransportRequest['status'] | undefined,
          priority: (priority || undefined) as TmsPriority | undefined,
        }),
        tmsLocationsApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setRows(requests)
      setLocations(locs)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load requests'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, status, priority])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<TmsTransportRequest, unknown>[]>(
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
        header: 'Request',
        cell: ({ row }) => (
          <div className="min-w-[12rem]">
            <p className="font-medium">{row.original.title || '—'}</p>
            <p className="text-xs text-muted-foreground">{row.original.customerName || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'priority',
        header: 'Priority',
        cell: ({ row }) => {
          const p = row.original.priority ?? 'NORMAL'
          return (
            <Badge variant={PRIORITY_BADGE_VARIANT[p]} className="text-[10px]">
              {PRIORITY_LABEL[p]}
            </Badge>
          )
        },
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
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'dueAt',
        header: 'Due',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {row.original.dueAt ? new Date(row.original.dueAt).toLocaleString() : '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const r = row.original
          return (
            <div className="flex justify-end gap-0.5">
              <Button
                type="button"
                variant="ghost"
                className="size-8 p-0"
                aria-label={`View ${r.number}`}
                title="View"
                onClick={(e) => {
                  e.stopPropagation()
                  void navigate(`/tms/requests/${r.id}`)
                }}
              >
                <Eye className="size-3.5" />
              </Button>
              {r.status === 'DRAFT' ? (
                <Can any={[TmsPermissions.CREATE]}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-8 p-0"
                    aria-label={`Edit ${r.number}`}
                    title="Edit draft"
                    onClick={(e) => {
                      e.stopPropagation()
                      void navigate(`/tms/requests/${r.id}/edit`)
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
    [locMap, navigate],
  )

  return (
    <section className="space-y-4">
      <PageHeader
        title="Transport requests"
        subtitle="Customer transport needs — priority, route and cargo estimates."
      >
        <Can any={[TmsPermissions.CREATE]}>
          <Link to="/tms/requests/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              New request
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Requests">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Number, title, customer…"
            />
          </Field>
          <Field label="Status" className="w-40">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'SUBMITTED', label: 'Submitted' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'IN_PROGRESS', label: 'In progress' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </Field>
          <Field label="Priority" className="w-36">
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={[
                { value: '', label: 'All priorities' },
                { value: 'LOW', label: 'Low' },
                { value: 'NORMAL', label: 'Normal' },
                { value: 'HIGH', label: 'High' },
                { value: 'URGENT', label: 'Urgent' },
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
            emptyMessage="No transport requests yet"
            onRowClick={(row) => void navigate(`/tms/requests/${row.id}`)}
          />
        )}
      </SectionCard>
    </section>
  )
}