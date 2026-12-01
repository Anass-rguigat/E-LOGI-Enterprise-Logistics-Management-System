import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Package,
  Plus,
  ScanBarcode,
  Truck,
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
  tmsLoadingApi,
  tmsTripsApi,
  tmsVehiclesApi,
  type TmsLoadingPlan,
  type TmsLoadingPlanStatus,
  type TmsReturnGoods,
  type TmsTrip,
  type TmsVehicle,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

const STATUS_VARIANT: Record<
  TmsLoadingPlanStatus,
  'secondary' | 'success' | 'warning' | 'outline' | 'destructive'
> = {
  DRAFT: 'outline',
  READY: 'secondary',
  IN_PROGRESS: 'warning',
  VALIDATED: 'secondary',
  AUTHORIZED: 'success',
  DEPARTED: 'success',
  CANCELLED: 'destructive',
}

export function TmsLoadingPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [orgId, setOrgId] = useState('')
  const [plans, setPlans] = useState<TmsLoadingPlan[]>([])
  const [returns, setReturns] = useState<TmsReturnGoods[]>([])
  const [trips, setTrips] = useState<TmsTrip[]>([])
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [tripId, setTripId] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    tripId: '',
    zoneCode: 'DOCK-1',
    zoneName: 'Loading dock 1',
    assignedToName: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      const [p, r, t, v] = await Promise.all([
        tmsLoadingApi.listPlans({
          organisationId: org.id,
          status: (status || undefined) as TmsLoadingPlanStatus | undefined,
          vehicleId: vehicleId || undefined,
          tripId: tripId || undefined,
          q: q.trim() || undefined,
        }),
        tmsLoadingApi.listReturns({ organisationId: org.id }),
        tmsTripsApi.list({ organisationId: org.id }),
        tmsVehiclesApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setPlans(p)
      setReturns(r)
      setTrips(t)
      setVehicles(v)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load loading & dispatch'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, status, vehicleId, tripId])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const active = plans.filter((p) => !['CANCELLED', 'DEPARTED'].includes(p.status))
    const loadingNow = plans.filter((p) => p.status === 'IN_PROGRESS').length
    const awaitingAuth = plans.filter((p) => p.status === 'VALIDATED' || p.status === 'AUTHORIZED').length
    const capacityFails = plans.filter((p) => !p.capacityOk && p.status !== 'CANCELLED').length
    return {
      active: active.length,
      loadingNow,
      awaitingAuth,
      capacityFails,
      openReturns: returns.filter((r) => r.status !== 'CLOSED').length,
    }
  }, [plans, returns])

  const eligibleTrips = useMemo(
    () =>
      trips.filter((t) =>
        ['PLANNED', 'ASSIGNED', 'LOADING'].includes(t.status)
        && !plans.some((p) => p.tripId === t.id && p.status !== 'CANCELLED'),
      ),
    [trips, plans],
  )

  async function createPlan(event: FormEvent) {
    event.preventDefault()
    if (!form.tripId) {
      toast.danger('Select a trip')
      return
    }
    setSaving(true)
    try {
      const created = await tmsLoadingApi.createPlan({
        organisationId: orgId,
        tripId: form.tripId,
        zoneCode: form.zoneCode.trim() || undefined,
        zoneName: form.zoneName.trim() || undefined,
        assignedToName: form.assignedToName.trim() || undefined,
      })
      toast.success(`${created.number} created`)
      setCreateOpen(false)
      void navigate(`/tms/loading/${created.id}`)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not create loading plan'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState label="Loading plans…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const tripLabel = (id: string) => trips.find((t) => t.id === id)?.number || id.slice(0, 8)
  const vehicleLabel = (id: string | null) => {
    if (!id) return '—'
    const v = vehicles.find((x) => x.id === id)
    return v ? `${v.code} · ${v.plateNumber}` : id.slice(0, 8)
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Loading & dispatch"
        subtitle="Plan → prepare → load → validate → authorize → depart. Capacity, scans, discrepancies and returns in one place."
        actions={
          <Can any={[TmsPermissions.DISPATCH]}>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button type="button" className="gap-1.5">
                  <Plus className="size-4" />
                  New loading plan
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create loading plan from trip</DialogTitle>
                </DialogHeader>
                <form onSubmit={createPlan} className="grid gap-3">
                  <Field label="Trip" required>
                    <Select
                      value={form.tripId}
                      onChange={(e) => setForm((f) => ({ ...f, tripId: e.target.value }))}
                      options={[
                        { value: '', label: 'Select trip with shipments…' },
                        ...eligibleTrips.map((t) => ({
                          value: t.id,
                          label: `${t.number} · ${t.title} (${t.status})`,
                        })),
                      ]}
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Zone code">
                      <Input
                        value={form.zoneCode}
                        onChange={(e) => setForm((f) => ({ ...f, zoneCode: e.target.value }))}
                      />
                    </Field>
                    <Field label="Zone name">
                      <Input
                        value={form.zoneName}
                        onChange={(e) => setForm((f) => ({ ...f, zoneName: e.target.value }))}
                      />
                    </Field>
                  </div>
                  <Field label="Assigned loader">
                    <Input
                      value={form.assignedToName}
                      onChange={(e) => setForm((f) => ({ ...f, assignedToName: e.target.value }))}
                      placeholder="Name or team"
                    />
                  </Field>
                  <DialogFooter>
                    <ShadcnButton type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                      Cancel
                    </ShadcnButton>
                    <Button type="submit" loading={saving}>
                      Create plan
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </Can>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active plans" value={stats.active} hint="Not departed" icon={Package} />
        <KpiCard label="Loading now" value={stats.loadingNow} hint="In progress" icon={ScanBarcode} />
        <KpiCard
          label="Ready to dispatch"
          value={stats.awaitingAuth}
          hint="Validated / authorized"
          icon={CheckCircle2}
        />
        <KpiCard
          label="Capacity alerts"
          value={stats.capacityFails}
          hint={`${stats.openReturns} open returns`}
          icon={Truck}
        />
      </div>

      <SectionCard title="Filters">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Plan or zone…" />
          </Field>
          <Field label="Status" className="w-44">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'READY', label: 'Ready' },
                { value: 'IN_PROGRESS', label: 'In progress' },
                { value: 'VALIDATED', label: 'Validated' },
                { value: 'AUTHORIZED', label: 'Authorized' },
                { value: 'DEPARTED', label: 'Departed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </Field>
          <Field label="Vehicle" className="min-w-[12rem]">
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
          <Field label="Trip" className="min-w-[12rem]">
            <Select
              value={tripId}
              onChange={(e) => setTripId(e.target.value)}
              options={[
                { value: '', label: 'All trips' },
                ...trips.map((t) => ({
                  value: t.id,
                  label: `${t.number} · ${t.status}`,
                })),
              ]}
            />
          </Field>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </SectionCard>

      <Tabs defaultValue="plans">
        <TabsList>
          <TabsTrigger value="plans">Loading plans</TabsTrigger>
          <TabsTrigger value="returns">Return goods ({stats.openReturns})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="plans" className="mt-4">
          <SectionCard title="Plans by trip / vehicle" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead>Trip</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Load</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      No loading plans yet — create one from an assigned trip with shipments
                    </TableCell>
                  </TableRow>
                ) : (
                  plans.map((p) => (
                    <TableRow
                      key={p.id}
                      className="cursor-pointer"
                      onClick={() => void navigate(`/tms/loading/${p.id}`)}
                    >
                      <TableCell>
                        <div className="font-mono text-xs text-muted-foreground">{p.number}</div>
                        <div className="font-medium">{p.priority}</div>
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`/tms/trips/${p.tripId}`}
                          className="text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {tripLabel(p.tripId)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-sm">{vehicleLabel(p.vehicleId)}</TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{p.zoneCode || '—'}</div>
                        <div className="text-xs text-muted-foreground">{p.zoneName}</div>
                      </TableCell>
                      <TableCell className="tabular-nums text-sm">
                        {p.loadedPackages}/{p.plannedPackages} pkg
                        <div className="text-xs text-muted-foreground">
                          {Number(p.loadedWeightKg).toFixed(0)}/{Number(p.plannedWeightKg).toFixed(0)} kg
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.capacityOk ? 'success' : 'destructive'}>
                          {p.capacityOk ? 'OK' : 'Over'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANT[p.status]}>
                          {p.status.replaceAll('_', ' ')}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="returns" className="mt-4">
          <SectionCard title="Return goods" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reported</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {returns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                      No return goods reported
                    </TableCell>
                  </TableRow>
                ) : (
                  returns.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs">{r.number}</TableCell>
                      <TableCell>{r.reason || '—'}</TableCell>
                      <TableCell className="tabular-nums">{r.quantity}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{r.status.replaceAll('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(r.reportedAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <div className="flex flex-wrap gap-1">
                            {r.status === 'REPORTED' ? (
                              <>
                                <ShadcnButton
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    void tmsLoadingApi
                                      .advanceReturn(r.id, 'IN_TRANSIT')
                                      .then(() => {
                                        toast.success('Return in transit')
                                        void load()
                                      })
                                      .catch((err) =>
                                        toast.danger(auth.problemMessage(err, 'Advance failed')),
                                      )
                                  }
                                >
                                  In transit
                                </ShadcnButton>
                                <ShadcnButton
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    void tmsLoadingApi
                                      .advanceReturn(r.id, 'RECEIVED')
                                      .then(() => {
                                        toast.success('Return received')
                                        void load()
                                      })
                                      .catch((err) =>
                                        toast.danger(auth.problemMessage(err, 'Advance failed')),
                                      )
                                  }
                                >
                                  Receive
                                </ShadcnButton>
                              </>
                            ) : null}
                            {r.status === 'IN_TRANSIT' ? (
                              <ShadcnButton
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  void tmsLoadingApi
                                    .advanceReturn(r.id, 'RECEIVED')
                                    .then(() => {
                                      toast.success('Return received')
                                      void load()
                                    })
                                    .catch((err) =>
                                      toast.danger(auth.problemMessage(err, 'Advance failed')),
                                    )
                                }
                              >
                                Receive
                              </ShadcnButton>
                            ) : null}
                            {r.status === 'RECEIVED' || r.status === 'IN_TRANSIT' ? (
                              <ShadcnButton
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  void tmsLoadingApi
                                    .advanceReturn(r.id, 'CLOSED')
                                    .then(() => {
                                      toast.success('Return closed')
                                      void load()
                                    })
                                    .catch((err) =>
                                      toast.danger(auth.problemMessage(err, 'Advance failed')),
                                    )
                                }
                              >
                                Close
                              </ShadcnButton>
                            ) : null}
                          </div>
                        </Can>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <SectionCard title="Departed & completed loading" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead>Trip</TableHead>
                  <TableHead>Departed</TableHead>
                  <TableHead>Arrived</TableHead>
                  <TableHead>Unloaded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.filter((p) => p.status === 'DEPARTED' || p.departedAt).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-muted-foreground">
                      No dispatch history yet
                    </TableCell>
                  </TableRow>
                ) : (
                  plans
                    .filter((p) => p.status === 'DEPARTED' || p.departedAt)
                    .map((p) => (
                      <TableRow
                        key={p.id}
                        className="cursor-pointer"
                        onClick={() => void navigate(`/tms/loading/${p.id}`)}
                      >
                        <TableCell className="font-mono text-xs">{p.number}</TableCell>
                        <TableCell>{tripLabel(p.tripId)}</TableCell>
                        <TableCell className="text-sm">
                          {p.departedAt ? new Date(p.departedAt).toLocaleString() : '—'}
                        </TableCell>
                        <TableCell className="text-sm">
                          {p.arrivedAt ? new Date(p.arrivedAt).toLocaleString() : '—'}
                        </TableCell>
                        <TableCell className="text-sm">
                          {p.unloadedAt ? new Date(p.unloadedAt).toLocaleString() : '—'}
                        </TableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </section>
  )
}
