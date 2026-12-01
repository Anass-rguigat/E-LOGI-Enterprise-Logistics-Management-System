import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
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
import { organisationApi } from '../warehouse/warehouse.api'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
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
  tmsMaintenanceApi,
  tmsVehiclesApi,
  type TmsMaintOrderStatus,
  type TmsMaintScheduleType,
  type TmsMaintenanceOrder,
  type TmsMaintenanceReminder,
  type TmsMaintenanceSchedule,
  type TmsVehicle,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

const STATUS_VARIANT: Record<
  TmsMaintOrderStatus,
  'secondary' | 'success' | 'warning' | 'outline' | 'destructive'
> = {
  REQUESTED: 'secondary',
  APPROVED: 'outline',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'destructive',
}

function fmtDate(v: string | null | undefined) {
  return v ? v.slice(0, 10) : '—'
}

function fmtMoney(v: number | null | undefined, currency = 'MAD') {
  if (v == null) return '—'
  return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
}

export function TmsMaintenancePage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orders, setOrders] = useState<TmsMaintenanceOrder[]>([])
  const [schedules, setSchedules] = useState<TmsMaintenanceSchedule[]>([])
  const [reminders, setReminders] = useState<TmsMaintenanceReminder[]>([])
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [schedOpen, setSchedOpen] = useState(false)
  const [savingSched, setSavingSched] = useState(false)
  const [schedForm, setSchedForm] = useState({
    vehicleId: '',
    title: '',
    scheduleType: 'PREVENTIVE' as TmsMaintScheduleType,
    intervalKm: '10000',
    intervalDays: '180',
    notes: '',
  })

  const vehicleLabel = useMemo(() => {
    const map = new Map(vehicles.map((v) => [v.id, `${v.code} · ${v.plateNumber}`]))
    return (id: string) => map.get(id) || id.slice(0, 8)
  }, [vehicles])

  const stats = useMemo(() => {
    const open = orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length
    const immobilized = orders.filter(
      (o) => o.vehicleWasImmobilized && !['COMPLETED', 'CANCELLED'].includes(o.status),
    ).length
    const completedCost = orders
      .filter((o) => o.status === 'COMPLETED')
      .reduce((s, o) => s + (o.totalCost || 0), 0)
    return {
      open,
      immobilized,
      reminders: reminders.length,
      overdue: reminders.filter((r) => r.overdue).length,
      completedCost,
    }
  }, [orders, reminders])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [orderList, scheduleList, reminderList, vehicleList] = await Promise.all([
        tmsMaintenanceApi.listOrders({
          organisationId: org.id,
          vehicleId: vehicleId || undefined,
          status: (status as TmsMaintOrderStatus) || undefined,
          q: q.trim() || undefined,
        }),
        tmsMaintenanceApi.listSchedules({
          organisationId: org.id,
          vehicleId: vehicleId || undefined,
          activeOnly: true,
        }),
        tmsMaintenanceApi.reminders({ organisationId: org.id, withinDays: 30 }),
        tmsVehiclesApi.list({ organisationId: org.id }),
      ])
      setOrders(orderList)
      setSchedules(scheduleList)
      setReminders(reminderList)
      setVehicles(vehicleList)
      if (!schedForm.vehicleId && vehicleList[0]) {
        setSchedForm((f) => ({ ...f, vehicleId: vehicleList[0].id }))
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load maintenance'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, schedForm.vehicleId, status, vehicleId])

  useEffect(() => {
    void load()
  }, [load])

  async function createSchedule(event: FormEvent) {
    event.preventDefault()
    if (!schedForm.vehicleId || !schedForm.title.trim()) {
      toast.danger('Vehicle and title are required')
      return
    }
    setSavingSched(true)
    try {
      const org = await organisationApi.get()
      await tmsMaintenanceApi.createSchedule({
        organisationId: org.id,
        vehicleId: schedForm.vehicleId,
        title: schedForm.title.trim(),
        scheduleType: schedForm.scheduleType,
        intervalKm: Number(schedForm.intervalKm) || null,
        intervalDays: Number(schedForm.intervalDays) || null,
        notes: schedForm.notes.trim() || undefined,
      })
      toast.success('Preventive schedule created')
      setSchedOpen(false)
      setSchedForm((f) => ({ ...f, title: '', notes: '' }))
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not create schedule'))
    } finally {
      setSavingSched(false)
    }
  }

  async function removeSchedule(id: string) {
    try {
      await tmsMaintenanceApi.removeSchedule(id)
      toast.success('Schedule removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  const history = orders.filter((o) => o.status === 'COMPLETED' || o.status === 'CANCELLED')
  const activeOrders = orders.filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED')

  return (
    <section className="space-y-5">
      <PageHeader
        title="Maintenance"
        subtitle="Preventive schedules, repair orders, spare parts, immobilization and reminders."
      >
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <div className="flex flex-wrap gap-2">
            <Dialog open={schedOpen} onOpenChange={setSchedOpen}>
              <DialogTrigger asChild>
                <ShadcnButton type="button" variant="outline" className="gap-1.5">
                  <CalendarClock className="size-4" />
                  New schedule
                </ShadcnButton>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Preventive maintenance schedule</DialogTitle>
                  <DialogDescription>
                    Define km and/or day intervals. Reminders appear when due.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={createSchedule} className="grid gap-3">
                  <Field label="Vehicle" required>
                    <Select
                      value={schedForm.vehicleId}
                      onChange={(e) => setSchedForm((f) => ({ ...f, vehicleId: e.target.value }))}
                      options={[
                        { value: '', label: 'Select…' },
                        ...vehicles.map((v) => ({
                          value: v.id,
                          label: `${v.code} · ${v.plateNumber}`,
                        })),
                      ]}
                    />
                  </Field>
                  <Field label="Title" required>
                    <Input
                      value={schedForm.title}
                      onChange={(e) => setSchedForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="Oil change / brake inspection"
                    />
                  </Field>
                  <Field label="Type">
                    <Select
                      value={schedForm.scheduleType}
                      onChange={(e) =>
                        setSchedForm((f) => ({
                          ...f,
                          scheduleType: e.target.value as TmsMaintScheduleType,
                        }))
                      }
                      options={[
                        { value: 'PREVENTIVE', label: 'Preventive' },
                        { value: 'INSPECTION', label: 'Inspection' },
                        { value: 'SERVICE', label: 'Service' },
                        { value: 'OTHER', label: 'Other' },
                      ]}
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Interval (km)">
                      <Input
                        value={schedForm.intervalKm}
                        onChange={(e) => setSchedForm((f) => ({ ...f, intervalKm: e.target.value }))}
                        inputMode="decimal"
                      />
                    </Field>
                    <Field label="Interval (days)">
                      <Input
                        value={schedForm.intervalDays}
                        onChange={(e) => setSchedForm((f) => ({ ...f, intervalDays: e.target.value }))}
                        inputMode="numeric"
                      />
                    </Field>
                  </div>
                  <Field label="Notes">
                    <Textarea
                      value={schedForm.notes}
                      onChange={(e) => setSchedForm((f) => ({ ...f, notes: e.target.value }))}
                      rows={2}
                    />
                  </Field>
                  <DialogFooter>
                    <ShadcnButton type="button" variant="outline" onClick={() => setSchedOpen(false)}>
                      Cancel
                    </ShadcnButton>
                    <Button type="submit" loading={savingSched}>
                      Save schedule
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
            <Link to="/tms/maintenance/orders/new">
              <Button type="button" className="gap-1.5">
                <Plus className="size-4" />
                New request / repair
              </Button>
            </Link>
          </div>
        </Can>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Open orders" value={stats.open} hint="Requests & repairs" icon={Wrench} />
        <KpiCard
          label="Immobilized"
          value={stats.immobilized}
          hint="Out of service for maintenance"
          icon={AlertTriangle}
        />
        <KpiCard
          label="Reminders"
          value={stats.reminders}
          hint={`${stats.overdue} overdue`}
          icon={CalendarClock}
        />
        <KpiCard
          label="Completed costs"
          value={fmtMoney(stats.completedCost)}
          hint="History total"
          icon={CheckCircle2}
        />
      </div>

      <SectionCard title="Filters">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Number or title…" />
          </Field>
          <Field label="Status" className="w-44">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'REQUESTED', label: 'Requested' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'IN_PROGRESS', label: 'In progress' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </Field>
          <Field label="Vehicle" className="min-w-[14rem] flex-1">
            <Select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              options={[
                { value: '', label: 'All vehicles' },
                ...vehicles.map((v) => ({
                  value: v.id,
                  label: `${v.code} · ${v.plateNumber}`,
                })),
              ]}
            />
          </Field>
        </div>
      </SectionCard>

      {loading ? (
        <LoadingState label="Loading maintenance…" />
      ) : error ? (
        <ErrorState message={error}>
          <Button variant="secondary" type="button" onClick={() => void load()}>
            Retry
          </Button>
        </ErrorState>
      ) : (
        <Tabs defaultValue="orders">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="orders">
              Requests & repairs
              <Badge variant="secondary" className="ml-2">
                {activeOrders.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="schedules">Schedules</TabsTrigger>
            <TabsTrigger value="reminders">
              Reminders
              <Badge variant={stats.overdue ? 'warning' : 'secondary'} className="ml-2">
                {reminders.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="history">History & costs</TabsTrigger>
          </TabsList>

          <TabsContent value="orders">
            <SectionCard title="Maintenance requests & repair orders" flush>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Number</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Immobilized</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeOrders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No open maintenance orders
                      </TableCell>
                    </TableRow>
                  ) : (
                    activeOrders.map((o) => (
                      <TableRow
                        key={o.id}
                        className="cursor-pointer"
                        onClick={() => void navigate(`/tms/maintenance/orders/${o.id}`)}
                      >
                        <TableCell>
                          <p className="font-mono text-xs font-semibold">{o.number}</p>
                          <p className="text-sm">{o.title}</p>
                        </TableCell>
                        <TableCell>{vehicleLabel(o.vehicleId)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{o.orderType}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={STATUS_VARIANT[o.status]}>
                            {o.status.replaceAll('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>{o.priority}</TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(o.totalCost, o.currency)}</TableCell>
                        <TableCell>
                          {o.vehicleWasImmobilized ? (
                            <Badge variant="warning">Yes</Badge>
                          ) : (
                            <span className="text-muted-foreground">No</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>

          <TabsContent value="schedules">
            <SectionCard title="Preventive maintenance schedules" flush>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Interval</TableHead>
                    <TableHead>Next due</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        No active schedules
                      </TableCell>
                    </TableRow>
                  ) : (
                    schedules.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <p className="font-medium">{s.title}</p>
                          <Badge variant="secondary" className="mt-1">
                            {s.scheduleType}
                          </Badge>
                        </TableCell>
                        <TableCell>{vehicleLabel(s.vehicleId)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {[
                            s.intervalKm != null ? `${s.intervalKm} km` : null,
                            s.intervalDays != null ? `${s.intervalDays} days` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </TableCell>
                        <TableCell className="text-xs">
                          <p>{fmtDate(s.nextDueAt)}</p>
                          <p className="text-muted-foreground">
                            {s.nextDueOdometerKm != null ? `${s.nextDueOdometerKm} km` : '—'}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Can any={[TmsPermissions.FLEET_MANAGE]}>
                            <ShadcnButton
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 text-destructive"
                              onClick={() => void removeSchedule(s.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </ShadcnButton>
                          </Can>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>

          <TabsContent value="reminders">
            <SectionCard
              title="Maintenance reminders"
              description="Schedules due within 30 days or by current mileage."
              flush
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead>Due odometer</TableHead>
                    <TableHead>Current km</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reminders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        No upcoming reminders
                      </TableCell>
                    </TableRow>
                  ) : (
                    reminders.map((r) => (
                      <TableRow key={r.scheduleId}>
                        <TableCell className="font-medium">{r.title}</TableCell>
                        <TableCell>{vehicleLabel(r.vehicleId)}</TableCell>
                        <TableCell>{fmtDate(r.nextDueAt)}</TableCell>
                        <TableCell className="tabular-nums">
                          {r.nextDueOdometerKm != null ? `${r.nextDueOdometerKm} km` : '—'}
                        </TableCell>
                        <TableCell className="tabular-nums">{r.currentOdometerKm} km</TableCell>
                        <TableCell>
                          <Badge variant={r.overdue ? 'destructive' : 'warning'}>
                            {r.overdue ? 'Overdue' : 'Due soon'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>

          <TabsContent value="history">
            <SectionCard title="Maintenance history & costs" flush>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Number</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Labor</TableHead>
                    <TableHead>Parts</TableHead>
                    <TableHead>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No completed maintenance yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    history.map((o) => (
                      <TableRow
                        key={o.id}
                        className="cursor-pointer"
                        onClick={() => void navigate(`/tms/maintenance/orders/${o.id}`)}
                      >
                        <TableCell>
                          <p className="font-mono text-xs font-semibold">{o.number}</p>
                          <p className="text-sm">{o.title}</p>
                        </TableCell>
                        <TableCell>{vehicleLabel(o.vehicleId)}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_VARIANT[o.status]}>
                            {o.status.replaceAll('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {o.completedAt ? new Date(o.completedAt).toLocaleString() : '—'}
                        </TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(o.laborCost, o.currency)}</TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(o.partsCost, o.currency)}</TableCell>
                        <TableCell className="tabular-nums font-medium">
                          {fmtMoney(o.totalCost, o.currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}
    </section>
  )
}
