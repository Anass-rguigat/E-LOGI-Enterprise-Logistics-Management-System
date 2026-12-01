import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, Field, Input, LoadingState, PageHeader, Select } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import {
  tmsIncidentsApi,
  type TmsIncident,
  type TmsIncidentCategory,
  type TmsIncidentSeverity,
  type TmsIncidentStatus,
} from './tms.api'
import {
  formatDateTime,
  INCIDENT_CATEGORY_LABEL,
  INCIDENT_SEVERITY_BADGE,
  INCIDENT_SEVERITY_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

function Metric({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-md border border-border/70 bg-muted/20 px-3 py-2.5">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export function TmsIncidentsPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const tripIdFilter = searchParams.get('tripId') || ''
  const shipmentIdFilter = searchParams.get('shipmentId') || ''

  const [rows, setRows] = useState<TmsIncident[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | TmsIncidentStatus>('')
  const [severity, setSeverity] = useState<'' | TmsIncidentSeverity>('')
  const [category, setCategory] = useState<'' | TmsIncidentCategory>('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const incidents = await tmsIncidentsApi.list({
        organisationId: org.id,
        q: q.trim() || undefined,
        status: status || undefined,
        severity: severity || undefined,
        category: category || undefined,
        tripId: tripIdFilter || undefined,
        shipmentId: shipmentIdFilter || undefined,
      })
      setRows(incidents)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load incidents'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, status, severity, category, tripIdFilter, shipmentIdFilter])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const open = rows.filter((r) => r.status === 'OPEN').length
    const escalated = rows.filter((r) => r.status === 'ESCALATED').length
    const critical = rows.filter(
      (r) => r.severity === 'CRITICAL' && r.status !== 'RESOLVED',
    ).length
    const resolved = rows.filter((r) => r.status === 'RESOLVED').length
    return { open, escalated, critical, resolved, total: rows.length }
  }, [rows])

  const newHref = useMemo(() => {
    const params = new URLSearchParams()
    if (tripIdFilter) params.set('tripId', tripIdFilter)
    if (shipmentIdFilter) params.set('shipmentId', shipmentIdFilter)
    const qs = params.toString()
    return qs ? `/tms/incidents/new?${qs}` : '/tms/incidents/new'
  }, [tripIdFilter, shipmentIdFilter])

  const columns = useMemo<ColumnDef<TmsIncident, unknown>[]>(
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
        header: 'Incident',
        cell: ({ row }) => {
          const i = row.original
          return (
            <div className="min-w-[12rem]">
              <p className="font-medium">{i.title || '—'}</p>
              <div className="mt-0.5 flex flex-wrap gap-1">
                <Badge variant="outline" className="text-[10px]">
                  {INCIDENT_CATEGORY_LABEL[i.category] ?? i.category}
                </Badge>
                {i.locationNote ? (
                  <span className="text-xs text-muted-foreground">{i.locationNote}</span>
                ) : null}
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => (
          <Badge
            variant={INCIDENT_SEVERITY_BADGE[row.original.severity] ?? 'secondary'}
            className="text-[10px]"
          >
            {INCIDENT_SEVERITY_LABEL[row.original.severity] ?? row.original.severity}
          </Badge>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'links',
        header: 'Linked to',
        cell: ({ row }) => {
          const i = row.original
          if (!i.tripId && !i.shipmentId) {
            return <span className="text-xs text-muted-foreground">—</span>
          }
          return (
            <div className="space-y-0.5 text-xs">
              {i.tripId ? (
                <Link
                  className="block font-mono underline-offset-2 hover:underline"
                  to={`/tms/trips/${i.tripId}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {i.tripNumber || 'Trip'}
                </Link>
              ) : null}
              {i.shipmentId ? (
                <Link
                  className="block font-mono text-muted-foreground underline-offset-2 hover:underline"
                  to={`/tms/shipments/${i.shipmentId}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {i.shipmentNumber || 'Shipment'}
                </Link>
              ) : null}
            </div>
          )
        },
      },
      {
        id: 'reported',
        header: 'Reported',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatDateTime(row.original.createdAt) || '—'}
          </span>
        ),
      },
    ],
    [],
  )

  const filterNote =
    tripIdFilter || shipmentIdFilter
      ? [
          tripIdFilter ? 'filtered by trip' : null,
          shipmentIdFilter ? 'filtered by shipment' : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : null

  return (
    <section className="space-y-4">
      <PageHeader
        title="Transport incidents"
        subtitle="Operational exceptions on trips and shipments — delay, damage, safety and more"
      >
        <Can any={[TmsPermissions.INCIDENT]}>
          <Link to={newHref}>
            <Button type="button" className="gap-1.5">
              <Plus className="size-3.5" />
              Report incident
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Open" value={stats.open} hint="Awaiting action" />
        <Metric label="Escalated" value={stats.escalated} hint="Needs attention" />
        <Metric label="Critical open" value={stats.critical} hint="Highest severity" />
        <Metric label="Resolved" value={stats.resolved} hint="In this view" />
      </div>

      <SectionCard
        title="Incidents"
        description={filterNote || 'Search and triage transport exceptions'}
        headerAction={
          tripIdFilter || shipmentIdFilter ? (
            <Link to="/tms/incidents">
              <Button type="button" variant="ghost" className="h-8 px-2 text-xs">
                Clear link filter
              </Button>
            </Link>
          ) : null
        }
      >
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Number, title, location…"
            />
          </Field>
          <Field label="Status" className="w-40">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as '' | TmsIncidentStatus)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'OPEN', label: 'Open' },
                { value: 'ESCALATED', label: 'Escalated' },
                { value: 'RESOLVED', label: 'Resolved' },
              ]}
            />
          </Field>
          <Field label="Severity" className="w-40">
            <Select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as '' | TmsIncidentSeverity)}
              options={[
                { value: '', label: 'All severities' },
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
                { value: 'CRITICAL', label: 'Critical' },
              ]}
            />
          </Field>
          <Field label="Category" className="w-44">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as '' | TmsIncidentCategory)}
              options={[
                { value: '', label: 'All categories' },
                ...Object.entries(INCIDENT_CATEGORY_LABEL).map(([value, label]) => ({
                  value,
                  label,
                })),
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
            emptyMessage="No incidents match these filters"
            onRowClick={(row) => void navigate(`/tms/incidents/${row.id}`)}
          />
        )}
      </SectionCard>
    </section>
  )
}
