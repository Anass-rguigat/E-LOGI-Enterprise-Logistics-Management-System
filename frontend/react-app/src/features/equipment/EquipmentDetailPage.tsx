import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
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
import { employeesApi } from '../hr/employees.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  equipmentApi,
  equipmentMaintenanceApi,
  type EquipmentAssignment,
  type EquipmentInspection,
  type EquipmentOrder,
  type EquipmentSchedule,
  type EquipmentUsageLog,
  type WarehouseEquipment,
} from './equipment.api'
import { EquipmentPermissions } from './equipment.permissions'

export function EquipmentDetailPage() {
  const { equipmentId } = useParams<{ equipmentId: string }>()
  const auth = useAuth()
  const toast = useToast()

  const [doc, setDoc] = useState<WarehouseEquipment | null>(null)
  const [assignments, setAssignments] = useState<EquipmentAssignment[]>([])
  const [inspections, setInspections] = useState<EquipmentInspection[]>([])
  const [usage, setUsage] = useState<EquipmentUsageLog[]>([])
  const [schedules, setSchedules] = useState<EquipmentSchedule[]>([])
  const [orders, setOrders] = useState<EquipmentOrder[]>([])
  const [employees, setEmployees] = useState<{ id: string; label: string }[]>([])
  const [employeeId, setEmployeeId] = useState('')
  const [openUsageId, setOpenUsageId] = useState<string | null>(null)
  const [hourMeterEnd, setHourMeterEnd] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!equipmentId) return
    setLoading(true)
    setError(null)
    try {
      const e = await equipmentApi.get(equipmentId)
      const [a, i, u, sched, ord, emps] = await Promise.all([
        equipmentApi.listAssignments(equipmentId),
        equipmentApi.listInspections(equipmentId),
        equipmentApi.listUsage(equipmentId),
        equipmentMaintenanceApi.listSchedules({
          organisationId: e.organisationId,
          equipmentId,
          activeOnly: true,
        }),
        equipmentMaintenanceApi.listOrders({ organisationId: e.organisationId, equipmentId }),
        employeesApi.list({ size: 200, warehouseId: e.warehouseId, status: 'ACTIVE' }),
      ])
      setDoc(e)
      setAssignments(a)
      setInspections(i)
      setUsage(u)
      setSchedules(sched)
      setOrders(ord)
      setEmployees(
        emps.content.map((emp) => ({
          id: emp.id,
          label: `${emp.firstName} ${emp.lastName}`.trim() || emp.employeeNumber,
        })),
      )
      const open = u.find((l) => !l.endedAt)
      setOpenUsageId(open?.id ?? null)
      setHourMeterEnd(String(e.hourMeter))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load equipment'))
    } finally {
      setLoading(false)
    }
  }, [auth, equipmentId])

  useEffect(() => {
    void load()
  }, [load])

  async function assign() {
    if (!equipmentId) return
    setBusy(true)
    try {
      await equipmentApi.assign(equipmentId, { employeeId: employeeId || null })
      toast.success('Assigned')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Assign failed'))
    } finally {
      setBusy(false)
    }
  }

  async function release() {
    if (!equipmentId) return
    setBusy(true)
    try {
      await equipmentApi.release(equipmentId)
      toast.success('Released')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Release failed'))
    } finally {
      setBusy(false)
    }
  }

  async function recordInspection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!equipmentId) return
    const fd = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await equipmentApi.createInspection(equipmentId, {
        inspectorName: String(fd.get('inspectorName') || ''),
        nextDueAt: String(fd.get('nextDueAt') || '') || undefined,
        notes: String(fd.get('notes') || ''),
      })
      toast.success('Inspection recorded')
      void load()
      event.currentTarget.reset()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Inspection failed'))
    } finally {
      setBusy(false)
    }
  }

  async function startUsage() {
    if (!equipmentId) return
    setBusy(true)
    try {
      await equipmentApi.startUsage(equipmentId, { employeeId: employeeId || undefined })
      toast.success('Usage started')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not start usage'))
    } finally {
      setBusy(false)
    }
  }

  async function endUsage() {
    if (!equipmentId || !openUsageId) return
    setBusy(true)
    try {
      await equipmentApi.endUsage(equipmentId, {
        usageLogId: openUsageId,
        hourMeterEnd: hourMeterEnd ? Number(hourMeterEnd) : undefined,
      })
      toast.success('Usage ended')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not end usage'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState label="Loading equipment…" />
  if (error || !doc) {
    return (
      <ErrorState title="Equipment unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/equipment" label="Equipment" />
      <PageHeader title={`${doc.code} · ${doc.name}`} subtitle={doc.category.replaceAll('_', ' ')}>
        <Badge variant="secondary">{doc.status.replaceAll('_', ' ')}</Badge>
        <Can permission={EquipmentPermissions.UPDATE}>
          <Link to={`/equipment/${doc.id}/edit`}>
            <Button type="button" variant="secondary">
              Edit
            </Button>
          </Link>
        </Can>
        <Link to="/equipment/maintenance">
          <Button type="button" variant="secondary">
            Maintenance hub
          </Button>
        </Link>
      </PageHeader>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="inspections">Inspections</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4">
          <SectionCard title="Details">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Hour meter</dt>
                <dd>{doc.hourMeter}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Serial</dt>
                <dd>{doc.serialNumber || '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Next inspection</dt>
                <dd>{doc.nextInspectionAt?.slice(0, 10) ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Location</dt>
                <dd>{doc.locationLabel || '—'}</dd>
              </div>
            </dl>
          </SectionCard>
        </TabsContent>

        <TabsContent value="assignments" className="grid gap-4">
          <Can permission={EquipmentPermissions.UPDATE}>
            <SectionCard title="Assign">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Employee">
                  <Select
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="— None —"
                    options={employees.map((emp) => ({
                      value: emp.id,
                      label: emp.label,
                    }))}
                  />
                </Field>
                <Button type="button" disabled={busy} onClick={() => void assign()}>
                  Assign
                </Button>
                <Button type="button" variant="secondary" disabled={busy} onClick={() => void release()}>
                  Release
                </Button>
              </div>
            </SectionCard>
          </Can>
          <SectionCard title="History">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Released</TableHead>
                  <TableHead>Employee</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{new Date(a.assignedAt).toLocaleString()}</TableCell>
                    <TableCell>{a.releasedAt ? new Date(a.releasedAt).toLocaleString() : '—'}</TableCell>
                    <TableCell>{a.employeeId?.slice(0, 8) ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="inspections" className="grid gap-4">
          <Can permission={EquipmentPermissions.UPDATE}>
            <SectionCard title="Record inspection">
              <form className="grid gap-3" onSubmit={recordInspection}>
                <Field label="Inspector">
                  <Input name="inspectorName" />
                </Field>
                <Field label="Next due">
                  <Input name="nextDueAt" type="date" />
                </Field>
                <Field label="Notes">
                  <Input name="notes" />
                </Field>
                <Button type="submit" disabled={busy}>
                  Save inspection
                </Button>
              </form>
            </SectionCard>
          </Can>
          <SectionCard title="Inspection history">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Inspector</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inspections.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>{i.inspectedAt}</TableCell>
                    <TableCell>{i.result}</TableCell>
                    <TableCell>{i.inspectorName || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="usage" className="grid gap-4">
          <Can permission={EquipmentPermissions.UPDATE}>
            <SectionCard title="Usage session">
              {openUsageId ? (
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="Hour meter end">
                    <Input value={hourMeterEnd} onChange={(e) => setHourMeterEnd(e.target.value)} />
                  </Field>
                  <Button type="button" disabled={busy} onClick={() => void endUsage()}>
                    End usage
                  </Button>
                </div>
              ) : (
                <Button type="button" disabled={busy} onClick={() => void startUsage()}>
                  Start usage
                </Button>
              )}
            </SectionCard>
          </Can>
          <SectionCard title="Usage log">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Started</TableHead>
                  <TableHead>Ended</TableHead>
                  <TableHead>Hours</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usage.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{new Date(l.startedAt).toLocaleString()}</TableCell>
                    <TableCell>{l.endedAt ? new Date(l.endedAt).toLocaleString() : 'Open'}</TableCell>
                    <TableCell>{l.hoursUsed ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="maintenance" className="grid gap-4">
          <SectionCard title="Schedules">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Next due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.title}</TableCell>
                    <TableCell>{s.nextDueAt?.slice(0, 10) ?? s.nextDueHours ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
          <SectionCard title="Work orders">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link className="underline" to={`/equipment/orders/${o.id}`}>
                        {o.number}
                      </Link>
                    </TableCell>
                    <TableCell>{o.title}</TableCell>
                    <TableCell>{o.status}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}