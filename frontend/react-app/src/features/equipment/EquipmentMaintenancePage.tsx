import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, Wrench } from 'lucide-react'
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
import { organisationApi } from '../warehouse/warehouse.api'
import { KpiCard } from '@/shared/components/KpiCard'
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
  type EquipmentOrder,
  type EquipmentReminder,
  type EquipmentSchedule,
  type EquipmentScheduleType,
  type WarehouseEquipment,
} from './equipment.api'
import { EquipmentPermissions } from './equipment.permissions'

export function EquipmentMaintenancePage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [reminders, setReminders] = useState<EquipmentReminder[]>([])
  const [schedules, setSchedules] = useState<EquipmentSchedule[]>([])
  const [orders, setOrders] = useState<EquipmentOrder[]>([])
  const [equipment, setEquipment] = useState<WarehouseEquipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [orderForm, setOrderForm] = useState({
    equipmentId: '',
    title: '',
    orderType: 'REQUEST' as const,
    immobilize: false,
  })
  const [schedForm, setSchedForm] = useState({
    equipmentId: '',
    title: '',
    scheduleType: 'PREVENTIVE' as EquipmentScheduleType,
    intervalDays: '90',
    intervalHours: '',
  })

  const eqLabel = useMemo(() => {
    const map = new Map(equipment.map((e) => [e.id, `${e.code} · ${e.name}`]))
    return (id: string) => map.get(id) || id.slice(0, 8)
  }, [equipment])

  const stats = useMemo(() => {
    const open = orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length
    return { open, reminders: reminders.length, schedules: schedules.length }
  }, [orders, reminders, schedules])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const [rem, sched, ord, eq] = await Promise.all([
        equipmentApi.reminders(org.id),
        equipmentMaintenanceApi.listSchedules({ organisationId: org.id, activeOnly: true }),
        equipmentMaintenanceApi.listOrders({ organisationId: org.id }),
        equipmentApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setReminders(rem)
      setSchedules(sched)
      setOrders(ord)
      setEquipment(eq)
      if (eq[0] && !orderForm.equipmentId) {
        setOrderForm((f) => ({ ...f, equipmentId: eq[0].id }))
        setSchedForm((f) => ({ ...f, equipmentId: eq[0].id }))
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load maintenance data'))
    } finally {
      setLoading(false)
    }
  }, [auth, orderForm.equipmentId])

  useEffect(() => {
    void load()
  }, [load])

  async function createOrder(event: FormEvent) {
    event.preventDefault()
    if (!orderForm.equipmentId || !orderForm.title.trim()) {
      toast.danger('Equipment and title required')
      return
    }
    setSaving(true)
    try {
      const org = await organisationApi.get()
      const created = await equipmentMaintenanceApi.createOrder({
        organisationId: org.id,
        equipmentId: orderForm.equipmentId,
        title: orderForm.title.trim(),
        orderType: orderForm.orderType,
        immobilize: orderForm.immobilize,
      })
      toast.success('Work order created')
      void navigate(`/equipment/orders/${created.id}`)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  async function createSchedule(event: FormEvent) {
    event.preventDefault()
    if (!schedForm.equipmentId || !schedForm.title.trim()) {
      toast.danger('Equipment and title required')
      return
    }
    setSaving(true)
    try {
      const org = await organisationApi.get()
      await equipmentMaintenanceApi.createSchedule({
        organisationId: org.id,
        equipmentId: schedForm.equipmentId,
        title: schedForm.title.trim(),
        scheduleType: schedForm.scheduleType,
        intervalDays: schedForm.intervalDays ? Number(schedForm.intervalDays) : undefined,
        intervalHours: schedForm.intervalHours ? Number(schedForm.intervalHours) : undefined,
        active: true,
      })
      toast.success('Schedule created')
      setSchedForm((f) => ({ ...f, title: '' }))
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState label="Loading maintenance…" />
  if (error) {
    return (
      <ErrorState title="Maintenance unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader title="Equipment maintenance" subtitle="Schedules, reminders and work orders.">
        <Link to="/equipment">
          <Button type="button" variant="secondary">
            Equipment list
          </Button>
        </Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Open orders" value={stats.open} icon={Wrench} />
        <KpiCard label="Reminders" value={stats.reminders} icon={AlertTriangle} />
        <KpiCard label="Active schedules" value={stats.schedules} icon={Wrench} />
      </div>

      <Tabs defaultValue="reminders">
        <TabsList>
          <TabsTrigger value="reminders">Reminders</TabsTrigger>
          <TabsTrigger value="schedules">Schedules</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
        </TabsList>

        <TabsContent value="reminders">
          <SectionCard title="Due / overdue">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Equipment</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Detail</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {reminders.map((r, idx) => (
                  <TableRow key={`${r.equipmentId}-${r.reminderType}-${idx}`}>
                    <TableCell>
                      <Link className="underline" to={`/equipment/${r.equipmentId}`}>
                        {r.equipmentCode}
                      </Link>
                    </TableCell>
                    <TableCell>{r.reminderType.replaceAll('_', ' ')}</TableCell>
                    <TableCell>{r.detail}</TableCell>
                    <TableCell>
                      {r.overdue ? <Badge variant="destructive">Overdue</Badge> : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="schedules" className="grid gap-4">
          <Can permission={EquipmentPermissions.MAINTAIN}>
            <SectionCard title="New schedule">
              <form className="grid gap-3" onSubmit={createSchedule}>
                <Field label="Equipment" required>
                  <Select
                    value={schedForm.equipmentId}
                    onChange={(e) => setSchedForm((f) => ({ ...f, equipmentId: e.target.value }))}
                    placeholder="Select equipment"
                    options={equipment.map((eq) => ({
                      value: eq.id,
                      label: `${eq.code} · ${eq.name}`,
                    }))}
                  />
                </Field>
                <Field label="Title" required>
                  <Input
                    value={schedForm.title}
                    onChange={(e) => setSchedForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Interval (days)">
                    <Input
                      value={schedForm.intervalDays}
                      onChange={(e) => setSchedForm((f) => ({ ...f, intervalDays: e.target.value }))}
                    />
                  </Field>
                  <Field label="Interval (hours)">
                    <Input
                      value={schedForm.intervalHours}
                      onChange={(e) => setSchedForm((f) => ({ ...f, intervalHours: e.target.value }))}
                    />
                  </Field>
                </div>
                <Button type="submit" disabled={saving}>
                  Create schedule
                </Button>
              </form>
            </SectionCard>
          </Can>
          <SectionCard title="Schedules">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Equipment</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Next due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{eqLabel(s.equipmentId)}</TableCell>
                    <TableCell>{s.title}</TableCell>
                    <TableCell>{s.nextDueAt?.slice(0, 10) ?? s.nextDueHours ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="orders" className="grid gap-4">
          <Can permission={EquipmentPermissions.MAINTAIN}>
            <SectionCard title="New work order">
              <form className="grid gap-3" onSubmit={createOrder}>
                <Field label="Equipment" required>
                  <Select
                    value={orderForm.equipmentId}
                    onChange={(e) => setOrderForm((f) => ({ ...f, equipmentId: e.target.value }))}
                    placeholder="Select equipment"
                    options={equipment.map((eq) => ({
                      value: eq.id,
                      label: `${eq.code} · ${eq.name}`,
                    }))}
                  />
                </Field>
                <Field label="Title" required>
                  <Input
                    value={orderForm.title}
                    onChange={(e) => setOrderForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </Field>
                <Field label="Immobilize equipment">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={orderForm.immobilize}
                      onChange={(e) => setOrderForm((f) => ({ ...f, immobilize: e.target.checked }))}
                    />
                    Set status to maintenance while open
                  </label>
                </Field>
                <Button type="submit" disabled={saving}>
                  Create order
                </Button>
              </form>
            </SectionCard>
          </Can>
          <SectionCard title="Work orders">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Equipment</TableHead>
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
                    <TableCell>{eqLabel(o.equipmentId)}</TableCell>
                    <TableCell>{o.title}</TableCell>
                    <TableCell>{o.status.replaceAll('_', ' ')}</TableCell>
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