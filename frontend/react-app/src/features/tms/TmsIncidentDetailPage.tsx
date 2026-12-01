import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { employeesApi } from '../hr/employees.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { tmsIncidentsApi, type TmsIncident } from './tms.api'
import {
  formatDateTime,
  INCIDENT_CATEGORY_LABEL,
  INCIDENT_SEVERITY_BADGE,
  INCIDENT_SEVERITY_LABEL,
  INCIDENT_STATUS_LABEL,
} from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  )
}

export function TmsIncidentDetailPage() {
  const { incidentId } = useParams()
  const auth = useAuth()
  const toast = useToast()
  const [doc, setDoc] = useState<TmsIncident | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showAssign, setShowAssign] = useState(false)
  const [assigneeId, setAssigneeId] = useState('')
  const [escalateReason, setEscalateReason] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [showResolve, setShowResolve] = useState(false)

  const load = useCallback(async () => {
    if (!incidentId) return
    setLoading(true)
    setError(null)
    try {
      const [incident, emps] = await Promise.all([
        tmsIncidentsApi.get(incidentId),
        employeesApi.list({ size: 200, status: 'ACTIVE' }),
      ])
      setDoc(incident)
      setAssigneeId(incident.assigneeEmployeeId || '')
      setEmployees(emps.content)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load incident'))
    } finally {
      setLoading(false)
    }
  }, [auth, incidentId])

  useEffect(() => {
    void load()
  }, [load])

  async function run<T>(fn: () => Promise<T>, ok: string) {
    setBusy(true)
    try {
      await fn()
      toast.success(ok)
      setShowAssign(false)
      setShowResolve(false)
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState label="Loading incident…" />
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

  const open = doc.status !== 'RESOLVED'
  const assignee = doc.assigneeEmployeeId
    ? employees.find((e) => e.id === doc.assigneeEmployeeId)
    : null
  const assigneeLabel = assignee
    ? `${assignee.firstName} ${assignee.lastName}`
    : doc.assigneeEmployeeId
      ? doc.assigneeEmployeeId.slice(0, 8)
      : null

  return (
    <section className="space-y-6">
      <BackNav to="/tms/incidents" label="Incidents" />

      <PageHeader title={doc.title || doc.number} subtitle={doc.number}>
        <StatusBadge status={doc.status} />
        <Badge
          variant={INCIDENT_SEVERITY_BADGE[doc.severity] ?? 'secondary'}
          className="text-[10px]"
        >
          {INCIDENT_SEVERITY_LABEL[doc.severity] ?? doc.severity}
        </Badge>
        <Badge variant="outline" className="text-[10px]">
          {INCIDENT_CATEGORY_LABEL[doc.category] ?? doc.category}
        </Badge>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/20 px-3 py-2.5">
        <Can any={[TmsPermissions.INCIDENT]}>
          {open ? (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => setShowAssign((v) => !v)}
              >
                {showAssign ? 'Hide assign' : 'Assign'}
              </Button>
              {doc.status === 'OPEN' ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () =>
                        tmsIncidentsApi.escalate(
                          doc.id,
                          escalateReason.trim() || undefined,
                        ),
                      'Escalated',
                    )
                  }
                >
                  Escalate
                </Button>
              ) : null}
              <Button
                type="button"
                disabled={busy}
                onClick={() => setShowResolve((v) => !v)}
              >
                {showResolve ? 'Hide resolve' : 'Resolve'}
              </Button>
            </>
          ) : null}
        </Can>
        {doc.tripId ? (
          <Link to={`/tms/trips/${doc.tripId}`}>
            <Button type="button" variant="secondary">
              Open trip{doc.tripNumber ? ` (${doc.tripNumber})` : ''}
            </Button>
          </Link>
        ) : null}
        {doc.shipmentId ? (
          <Link to={`/tms/shipments/${doc.shipmentId}`}>
            <Button type="button" variant="secondary">
              Open shipment{doc.shipmentNumber ? ` (${doc.shipmentNumber})` : ''}
            </Button>
          </Link>
        ) : null}
      </div>

      {open && showAssign ? (
        <SectionCard title="Assign owner" description="Hand off to an operations contact">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Employee" className="min-w-[16rem] flex-1">
              <Select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                options={[
                  { value: '', label: 'Select employee…' },
                  ...employees.map((e) => ({
                    value: e.id,
                    label: `${e.firstName} ${e.lastName}`,
                  })),
                ]}
              />
            </Field>
            <Button
              disabled={busy || !assigneeId}
              onClick={() =>
                void run(() => tmsIncidentsApi.assign(doc.id, assigneeId), 'Assigned')
              }
            >
              Save assignment
            </Button>
          </div>
        </SectionCard>
      ) : null}

      {open && doc.status === 'OPEN' ? (
        <div className="max-w-lg">
          <Field label="Escalate reason (optional)">
            <Input
              value={escalateReason}
              onChange={(e) => setEscalateReason(e.target.value)}
              placeholder="Why this needs escalation"
            />
          </Field>
        </div>
      ) : null}

      {open && showResolve ? (
        <SectionCard title="Resolve" description="Close with a short operational note">
          <Field label="Resolution notes">
            <Textarea
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              rows={3}
              placeholder="What was done to close this incident"
            />
          </Field>
          <Button
            className="mt-3"
            disabled={busy}
            onClick={() =>
              void run(
                () =>
                  tmsIncidentsApi.resolve(doc.id, resolutionNotes.trim() || undefined),
                'Resolved',
              )
            }
          >
            Confirm resolve
          </Button>
        </SectionCard>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <SectionCard title="Overview" description="What happened and where">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Fact label="Category">
                {INCIDENT_CATEGORY_LABEL[doc.category] ?? doc.category}
              </Fact>
              <Fact label="Severity">
                {INCIDENT_SEVERITY_LABEL[doc.severity] ?? doc.severity}
              </Fact>
              <Fact label="Status">
                {INCIDENT_STATUS_LABEL[doc.status] ?? doc.status}
              </Fact>
              <Fact label="Location">{doc.locationNote?.trim() || null}</Fact>
              <Fact label="Assignee">{assigneeLabel}</Fact>
              <Fact label="Reported">{formatDateTime(doc.createdAt) || null}</Fact>
              <Fact label="Updated">{formatDateTime(doc.updatedAt) || null}</Fact>
            </dl>
            {doc.description?.trim() ? (
              <div className="mt-4 border-t border-border pt-4">
                <p className="text-xs text-muted-foreground">Description</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{doc.description}</p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">No description provided.</p>
            )}
          </SectionCard>

          {doc.status === 'ESCALATED' || doc.escalateReason ? (
            <SectionCard title="Escalation">
              <dl className="grid gap-3 sm:grid-cols-2">
                <Fact label="Escalated at">{formatDateTime(doc.escalatedAt) || null}</Fact>
                <Fact label="Reason">{doc.escalateReason?.trim() || null}</Fact>
              </dl>
            </SectionCard>
          ) : null}

          {doc.status === 'RESOLVED' ? (
            <SectionCard title="Resolution">
              <dl className="grid gap-3 sm:grid-cols-2">
                <Fact label="Resolved at">{formatDateTime(doc.resolvedAt) || null}</Fact>
                <Fact label="Notes">{doc.resolutionNotes?.trim() || null}</Fact>
              </dl>
            </SectionCard>
          ) : null}
        </div>

        <div className="space-y-6">
          <SectionCard title="Linked operations" description="Trip and shipment context">
            <dl className="grid gap-3">
              <Fact label="Trip">
                {doc.tripId ? (
                  <Link
                    className="font-mono underline-offset-2 hover:underline"
                    to={`/tms/trips/${doc.tripId}`}
                  >
                    {doc.tripNumber || doc.tripId.slice(0, 8)}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Not linked</span>
                )}
              </Fact>
              <Fact label="Shipment">
                {doc.shipmentId ? (
                  <Link
                    className="font-mono underline-offset-2 hover:underline"
                    to={`/tms/shipments/${doc.shipmentId}`}
                  >
                    {doc.shipmentNumber || doc.shipmentId.slice(0, 8)}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Not linked</span>
                )}
              </Fact>
            </dl>
            {!doc.tripId && !doc.shipmentId ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Standalone incident — report from a trip or shipment to keep operational context.
              </p>
            ) : null}
          </SectionCard>
        </div>
      </div>
    </section>
  )
}
