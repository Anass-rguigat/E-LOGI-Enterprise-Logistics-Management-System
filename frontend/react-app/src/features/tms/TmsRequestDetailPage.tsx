import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import {
  tmsLocationsApi,
  tmsModesApi,
  tmsRequestsApi,
  type TmsLocation,
  type TmsMode,
  type TmsTransportRequest,
} from './tms.api'
import {
  PRIORITY_BADGE_VARIANT,
  PRIORITY_LABEL,
  routeLabel,
  SERVICE_TYPE_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'

function fmtDt(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString()
}

export function TmsRequestDetailPage() {
  const { requestId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [doc, setDoc] = useState<TmsTransportRequest | null>(null)
  const [locations, setLocations] = useState<TmsLocation[]>([])
  const [mode, setMode] = useState<TmsMode | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)

  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, { code: l.code, name: l.name }])),
    [locations],
  )

  const load = useCallback(async () => {
    if (!requestId) return
    setLoading(true)
    setError(null)
    try {
      const r = await tmsRequestsApi.get(requestId)
      setDoc(r)
      const [locs, modeDoc] = await Promise.all([
        tmsLocationsApi.list({ organisationId: r.organisationId, activeOnly: true }),
        r.modeId ? tmsModesApi.get(r.modeId).catch(() => null) : Promise.resolve(null),
      ])
      setLocations(locs)
      setMode(modeDoc)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load request'))
    } finally {
      setLoading(false)
    }
  }, [auth, requestId])

  useEffect(() => {
    void load()
  }, [load])

  async function run(action: () => Promise<TmsTransportRequest>, ok: string) {
    setBusy(true)
    try {
      const updated = await action()
      setDoc(updated)
      toast.success(ok)
      setShowCancel(false)
      setCancelReason('')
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
  const canSubmit = doc.status === 'DRAFT'
  const canApprove = doc.status === 'SUBMITTED'
  const canCancel = doc.status !== 'CANCELLED' && doc.status !== 'COMPLETED'
  const canCreateShipment = Boolean(doc.originLocationId && doc.destLocationId)
  const service = doc.serviceType ?? 'STANDARD'
  const priority = doc.priority ?? 'NORMAL'

  return (
    <section className="space-y-6">
      <BackNav to="/tms/requests" label="Requests" />
      <PageHeader
        title={doc.title || doc.number}
        subtitle={`${doc.number}${doc.reference ? ` · ${doc.reference}` : ''}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={doc.status} />
          <Badge variant={PRIORITY_BADGE_VARIANT[priority]} className="text-[10px]">
            {PRIORITY_LABEL[priority]}
          </Badge>
        </div>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/20 px-3 py-2.5">
        <Can any={[TmsPermissions.CREATE]}>
          {isDraft ? (
            <Link to={`/tms/requests/${doc.id}/edit`}>
              <Button type="button" variant="secondary" className="gap-1.5" disabled={busy}>
                <Pencil className="size-3.5" />
                Edit draft
              </Button>
            </Link>
          ) : null}
          {canSubmit ? (
            <Button
              disabled={busy}
              onClick={() => void run(() => tmsRequestsApi.submit(doc.id), 'Submitted')}
            >
              Submit
            </Button>
          ) : null}
          {canApprove ? (
            <Button
              disabled={busy}
              onClick={() => void run(() => tmsRequestsApi.approve(doc.id), 'Approved')}
            >
              Approve
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !canCreateShipment}
            title={canCreateShipment ? undefined : 'Set origin and destination first'}
            onClick={() => void navigate(`/tms/shipments/new?requestId=${doc.id}`)}
          >
            Create shipment
          </Button>
          <Link to={`/tms/shipments?requestId=${doc.id}`}>
            <Button type="button" variant="secondary">
              View shipments
            </Button>
          </Link>
        </Can>
        <Can any={[TmsPermissions.CANCEL]}>
          {canCancel ? (
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => setShowCancel((v) => !v)}
            >
              Cancel request
            </Button>
          ) : null}
        </Can>
      </div>

      {showCancel && canCancel ? (
        <div className="flex flex-col gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-3 sm:flex-row sm:items-end">
          <Field label="Cancel reason" className="flex-1">
            <Input
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason"
            />
          </Field>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() =>
              void run(() => tmsRequestsApi.cancel(doc.id, cancelReason || undefined), 'Cancelled')
            }
          >
            Confirm cancel
          </Button>
        </div>
      ) : null}

      <SectionCard title="Overview">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Service</dt>
            <dd className="mt-0.5">
              <Badge variant="secondary" className="text-[10px]">
                {SERVICE_TYPE_LABEL[service]}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Mode</dt>
            <dd>{mode ? `${mode.code} — ${mode.name}` : doc.modeId ? '—' : 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Reference</dt>
            <dd className="font-mono text-xs">{doc.reference || '—'}</dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-muted-foreground">Route</dt>
            <dd>{routeLabel(locMap, doc.originLocationId, doc.destLocationId)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Scheduled</dt>
            <dd>{fmtDt(doc.scheduledAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Due</dt>
            <dd>{fmtDt(doc.dueAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Requested</dt>
            <dd>{fmtDt(doc.requestedAt)}</dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Customer & contact">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Customer</dt>
            <dd>{doc.customerName || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Contact</dt>
            <dd>{doc.contactName || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{doc.contactPhone || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Cargo & estimates">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Description</dt>
            <dd>{doc.cargoDescription || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Weight / volume / packages</dt>
            <dd>
              {doc.estimatedWeightKg ?? 0} kg · {doc.estimatedVolumeM3 ?? 0} m³ ·{' '}
              {doc.estimatedPackages ?? 0} pkg · {doc.palletCount ?? 0} pal
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Flags</dt>
            <dd className="flex flex-wrap gap-1">
              {doc.hazmat ? (
                <Badge variant="warning" className="text-[10px]">
                  Hazmat
                </Badge>
              ) : null}
              {doc.temperatureControlled ? (
                <Badge variant="secondary" className="text-[10px]">
                  Temp. controlled
                </Badge>
              ) : null}
              {!doc.hazmat && !doc.temperatureControlled ? '—' : null}
            </dd>
          </div>
        </dl>
      </SectionCard>

      {doc.notes ? (
        <SectionCard title="Notes">
          <p className="text-sm whitespace-pre-wrap">{doc.notes}</p>
        </SectionCard>
      ) : null}
    </section>
  )
}
