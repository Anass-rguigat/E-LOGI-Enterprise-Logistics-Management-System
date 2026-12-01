import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, Pencil } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import {
  tmsGroupsApi,
  tmsIncidentsApi,
  tmsLocationsApi,
  tmsModesApi,
  tmsRequestsApi,
  tmsShipmentsApi,
  type TmsIncident,
  type TmsLocation,
  type TmsMode,
  type TmsShipment,
  type TmsShipmentGroup,
} from './tms.api'
import {
  formatDateRange,
  formatDateTime,
  hasCargoCapacity,
  INCIDENT_CATEGORY_LABEL,
  INCIDENT_SEVERITY_BADGE,
  INCIDENT_SEVERITY_LABEL,
  routeLabel,
  SERVICE_TYPE_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  )
}

export function TmsShipmentDetailPage() {
  const { shipmentId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const [doc, setDoc] = useState<TmsShipment | null>(null)
  const [requestNumber, setRequestNumber] = useState<string | null>(null)
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [mode, setMode] = useState<TmsMode | null>(null)
  const [groups, setGroups] = useState<TmsShipmentGroup[]>([])
  const [incidents, setIncidents] = useState<TmsIncident[]>([])
  const [groupId, setGroupId] = useState('')
  const [showGroup, setShowGroup] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )

  const load = useCallback(async () => {
    if (!shipmentId) return
    setLoading(true)
    setError(null)
    try {
      const s = await tmsShipmentsApi.get(shipmentId)
      setDoc(s)
      setGroupId(s.groupId || '')
      const [locs, grps, modeDoc, req, shipmentIncidents] = await Promise.all([
        tmsLocationsApi.list({ organisationId: s.organisationId, activeOnly: true }),
        tmsGroupsApi.list({ organisationId: s.organisationId }),
        s.modeId ? tmsModesApi.get(s.modeId).catch(() => null) : Promise.resolve(null),
        s.requestId ? tmsRequestsApi.get(s.requestId).catch(() => null) : Promise.resolve(null),
        tmsIncidentsApi
          .list({ organisationId: s.organisationId, shipmentId })
          .catch(() => [] as TmsIncident[]),
      ])
      setLocations(locs)
      setGroups(grps)
      setMode(modeDoc)
      setRequestNumber(req?.number ?? null)
      setIncidents(shipmentIncidents)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load shipment'))
    } finally {
      setLoading(false)
    }
  }, [auth, shipmentId])

  useEffect(() => {
    void load()
  }, [load])

  async function run<T>(fn: () => Promise<T>, ok: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(ok)
      setShowGroup(false)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState label="Loading…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!doc) return null

  const isDraft = doc.status === 'DRAFT'
  const service = doc.serviceType ?? 'STANDARD'
  const canGroup =
    groups.length > 0 && doc.status !== 'CANCELLED' && doc.status !== 'DELIVERED'
  const canCancel = doc.status !== 'CANCELLED' && doc.status !== 'DELIVERED'
  const incomplete = !hasCargoCapacity({
    cargoDescription: doc.cargoDescription,
    weightKg: doc.weightKg,
    volumeM3: doc.volumeM3,
    packageCount: doc.packageCount,
    palletCount: doc.palletCount,
  })
  const pickup = formatDateRange(doc.pickupWindowStart, doc.pickupWindowEnd)
  const delivery = formatDateRange(doc.deliveryWindowStart, doc.deliveryWindowEnd)
  const temp =
    doc.temperatureMinC != null || doc.temperatureMaxC != null
      ? `${doc.temperatureMinC ?? '—'} °C … ${doc.temperatureMaxC ?? '—'} °C`
      : ''
  const capacityParts = [
    (doc.weightKg ?? 0) > 0 ? `${doc.weightKg} kg` : null,
    (doc.volumeM3 ?? 0) > 0 ? `${doc.volumeM3} m³` : null,
    (doc.packageCount ?? 0) > 0 ? `${doc.packageCount} pkg` : null,
    (doc.palletCount ?? 0) > 0 ? `${doc.palletCount} pal` : null,
  ].filter(Boolean)
  const backTo = doc.requestId
    ? `/tms/shipments?requestId=${doc.requestId}`
    : '/tms/shipments'

  return (
    <section className="space-y-6">
      <BackNav to={backTo} label="Shipments" />
      <PageHeader
        title={doc.title || doc.number}
        subtitle={`${doc.number}${doc.customerReference ? ` · ${doc.customerReference}` : ''}`}
      >
        <StatusBadge status={doc.status} />
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/20 px-3 py-2.5">
        <Can any={[TmsPermissions.CREATE]}>
          {isDraft ? (
            <Link to={`/tms/shipments/${doc.id}/edit`}>
              <Button type="button" variant="secondary" className="gap-1.5" disabled={busy}>
                <Pencil className="size-3.5" />
                Edit draft
              </Button>
            </Link>
          ) : null}
          {isDraft ? (
            <Button
              disabled={busy || incomplete}
              title={incomplete ? 'Complete cargo details before marking ready' : undefined}
              onClick={() => void run(() => tmsShipmentsApi.ready(doc.id), 'Marked ready')}
            >
              Mark ready
            </Button>
          ) : null}
          {canGroup ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setShowGroup((v) => !v)}
            >
              Assign group
            </Button>
          ) : null}
          {doc.groupId ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void run(() => tmsShipmentsApi.ungroup(doc.id), 'Ungrouped')}
            >
              Ungroup
            </Button>
          ) : null}
        </Can>
        {doc.requestId ? (
          <Link to={`/tms/requests/${doc.requestId}`}>
            <Button type="button" variant="secondary">
              Open request{requestNumber ? ` (${requestNumber})` : ''}
            </Button>
          </Link>
        ) : null}
        <Can any={[TmsPermissions.CANCEL]}>
          {canCancel ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void run(() => tmsShipmentsApi.cancel(doc.id), 'Cancelled')}
            >
              Cancel shipment
            </Button>
          ) : null}
        </Can>
      </div>

      {incomplete && isDraft ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2.5 text-sm text-amber-950">
          <p>
            Cargo details are incomplete (description and capacity). Fill them before marking ready
            — usually the linked request was created without estimates.
          </p>
          <Link to={`/tms/shipments/${doc.id}/edit`}>
            <Button type="button" variant="secondary" className="gap-1.5">
              <Pencil className="size-3.5" />
              Complete cargo
            </Button>
          </Link>
        </div>
      ) : null}

      {showGroup && canGroup ? (
        <div className="flex flex-col gap-2 rounded-md border border-border/70 bg-muted/10 px-3 py-3 sm:flex-row sm:items-end">
          <Field label="Group" className="min-w-[14rem] flex-1">
            <Select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              options={[
                { value: '', label: 'Select group…' },
                ...groups.map((g) => ({ value: g.id, label: `${g.code} — ${g.name}` })),
              ]}
            />
          </Field>
          <Button
            variant="secondary"
            disabled={busy || !groupId}
            onClick={() => void run(() => tmsShipmentsApi.assignGroup(doc.id, groupId), 'Grouped')}
          >
            Confirm assign
          </Button>
        </div>
      ) : null}

      <SectionCard title="Overview">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Fact label="Service">
            <Badge variant="secondary" className="text-[10px]">
              {SERVICE_TYPE_LABEL[service]}
            </Badge>
          </Fact>
          <Fact label="Mode">
            {mode ? `${mode.code} — ${mode.name}` : null}
          </Fact>
          <Fact label="Group">
            {doc.groupId
              ? groups.find((g) => g.id === doc.groupId)?.name ?? doc.groupId.slice(0, 8)
              : null}
          </Fact>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-muted-foreground">Route</dt>
            <dd className="mt-0.5">{routeLabel(locMap, doc.originLocationId, doc.destLocationId)}</dd>
          </div>
          <Fact label="Capacity">{capacityParts.length ? capacityParts.join(' · ') : null}</Fact>
          <Fact label="Temperature">{temp || null}</Fact>
          <Fact label="Flags">
            {doc.hazmat ? (
              <Badge variant="warning" className="text-[10px]">
                Hazmat
              </Badge>
            ) : null}
          </Fact>
        </dl>
      </SectionCard>

      <SectionCard title="Cargo & commercial">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Fact label="Cargo">{doc.cargoDescription?.trim() || null}</Fact>
          <Fact label="Customer reference">
            {doc.customerReference ? (
              <span className="font-mono text-xs">{doc.customerReference}</span>
            ) : null}
          </Fact>
          <Fact label="Declared value">
            {(doc.declaredValue ?? 0) > 0 ? String(doc.declaredValue) : null}
          </Fact>
          <Fact label="Pickup window">{pickup || null}</Fact>
          <Fact label="Delivery window">{delivery || null}</Fact>
          <Fact label="Special instructions">{doc.specialInstructions?.trim() || null}</Fact>
          {!doc.cargoDescription?.trim() &&
          !(doc.declaredValue > 0) &&
          !pickup &&
          !delivery &&
          !doc.specialInstructions?.trim() ? (
            <p className="sm:col-span-2 text-sm text-muted-foreground">
              No commercial details yet.
              {isDraft ? ' Use Edit draft to add cargo, capacity and windows.' : null}
            </p>
          ) : null}
        </dl>
      </SectionCard>

      {doc.notes?.trim() ? (
        <SectionCard title="Notes">
          <p className="text-sm whitespace-pre-wrap">{doc.notes}</p>
        </SectionCard>
      ) : null}

      {(doc.deliveredAt || doc.failedAt || doc.failReason) && (
        <SectionCard title="Outcome">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Fact label="Delivered">{formatDateTime(doc.deliveredAt) || null}</Fact>
            <Fact label="Failed">{formatDateTime(doc.failedAt) || null}</Fact>
            <Fact label="Fail reason">{doc.failReason?.trim() || null}</Fact>
          </dl>
        </SectionCard>
      )}

      <SectionCard
        title="Incidents"
        description={
          incidents.length
            ? `${incidents.filter((i) => i.status !== 'RESOLVED').length} open · ${incidents.length} total`
            : 'Exceptions linked to this shipment'
        }
        headerAction={
          <Can any={[TmsPermissions.INCIDENT]}>
            <Link to={`/tms/incidents/new?shipmentId=${doc.id}`}>
              <Button type="button" variant="secondary" className="h-8 gap-1.5 px-2.5 text-xs">
                <AlertTriangle className="size-3.5" />
                Report
              </Button>
            </Link>
          </Can>
        }
      >
        {incidents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No incidents on this shipment.</p>
        ) : (
          <ul className="divide-y divide-border">
            {incidents.map((inc) => (
              <li
                key={inc.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      className="font-mono text-sm font-semibold underline-offset-2 hover:underline"
                      to={`/tms/incidents/${inc.id}`}
                    >
                      {inc.number}
                    </Link>
                    <StatusBadge status={inc.status} />
                    <Badge
                      variant={INCIDENT_SEVERITY_BADGE[inc.severity] ?? 'secondary'}
                      className="text-[10px]"
                    >
                      {INCIDENT_SEVERITY_LABEL[inc.severity] ?? inc.severity}
                    </Badge>
                  </div>
                  <p className="text-sm">{inc.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {[
                      INCIDENT_CATEGORY_LABEL[inc.category] ?? inc.category,
                      inc.tripNumber || null,
                      formatDateTime(inc.createdAt) || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {incidents.length > 0 ? (
          <div className="mt-3 border-t border-border pt-3">
            <Link
              className="text-xs text-muted-foreground underline-offset-2 hover:underline"
              to={`/tms/incidents?shipmentId=${doc.id}`}
            >
              View all on incidents board
            </Link>
          </div>
        ) : null}
      </SectionCard>
    </section>
  )
}
