import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  PackageCheck,
  Plus,
  ScanBarcode,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  tmsLoadingApi,
  tmsShipmentsApi,
  tmsTripsApi,
  tmsVehiclesApi,
  type TmsLoadingDiscrepancy,
  type TmsLoadingDiscrepancyType,
  type TmsLoadingLine,
  type TmsLoadingPlan,
  type TmsLoadingScan,
  type TmsPriority,
  type TmsShipment,
  type TmsTrip,
  type TmsUnloadConfirmation,
  type TmsVehicle,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

function pct(loaded: number, planned: number) {
  if (planned <= 0) return loaded > 0 ? 100 : 0
  return Math.min(100, Math.round((loaded / planned) * 100))
}

const PRIORITY_OPTS = [
  { value: 'LOW', label: 'Low' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
]

export function TmsLoadingDetailPage() {
  const { planId } = useParams<{ planId: string }>()
  const auth = useAuth()
  const toast = useToast()

  const [plan, setPlan] = useState<TmsLoadingPlan | null>(null)
  const [lines, setLines] = useState<TmsLoadingLine[]>([])
  const [scans, setScans] = useState<TmsLoadingScan[]>([])
  const [discrepancies, setDiscrepancies] = useState<TmsLoadingDiscrepancy[]>([])
  const [unloads, setUnloads] = useState<TmsUnloadConfirmation[]>([])
  const [trip, setTrip] = useState<TmsTrip | null>(null)
  const [vehicle, setVehicle] = useState<TmsVehicle | null>(null)
  const [shipments, setShipments] = useState<TmsShipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [barcode, setBarcode] = useState('')
  const [addShipmentId, setAddShipmentId] = useState('')
  const [zoneForm, setZoneForm] = useState({
    zoneCode: '',
    zoneName: '',
    assignedToName: '',
    priority: 'NORMAL' as TmsPriority,
  })
  const [discForm, setDiscForm] = useState({
    lineId: '',
    discrepancyType: 'SHORT' as TmsLoadingDiscrepancyType,
    expectedQty: '',
    actualQty: '',
    description: '',
  })
  const [returnForm, setReturnForm] = useState({
    reason: '',
    quantity: '1',
    shipmentId: '',
  })

  const load = useCallback(async () => {
    if (!planId) return
    setLoading(true)
    setError(null)
    try {
      const p = await tmsLoadingApi.getPlan(planId)
      const [l, s, d, t, ships, u] = await Promise.all([
        tmsLoadingApi.listLines(planId),
        tmsLoadingApi.listScans(planId),
        tmsLoadingApi.listDiscrepancies(planId),
        tmsTripsApi.get(p.tripId),
        tmsShipmentsApi.list({ organisationId: p.organisationId }),
        tmsLoadingApi.listUnloads(p.tripId),
      ])
      setPlan(p)
      setLines(l)
      setScans(s)
      setDiscrepancies(d)
      setTrip(t)
      setShipments(ships)
      setUnloads(u)
      setZoneForm({
        zoneCode: p.zoneCode || '',
        zoneName: p.zoneName || '',
        assignedToName: p.assignedToName || '',
        priority: p.priority,
      })
      if (p.vehicleId) setVehicle(await tmsVehiclesApi.get(p.vehicleId))
      else setVehicle(null)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load plan'))
    } finally {
      setLoading(false)
    }
  }, [auth, planId])

  useEffect(() => {
    void load()
  }, [load])

  const loadProgress = useMemo(() => {
    if (!plan) return 0
    return pct(plan.loadedPackages, plan.plannedPackages)
  }, [plan])

  const editable = plan?.status === 'DRAFT' || plan?.status === 'READY'
  const onPlanShipments = useMemo(() => new Set(lines.map((l) => l.shipmentId)), [lines])
  const addableShipments = useMemo(
    () =>
      shipments.filter(
        (s) =>
          !onPlanShipments.has(s.id)
          && ['READY', 'GROUPED', 'ASSIGNED'].includes(s.status),
      ),
    [shipments, onPlanShipments],
  )

  async function run(action: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try {
      await action()
      toast.success(ok)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  async function saveZone(event: FormEvent) {
    event.preventDefault()
    if (!plan) return
    await run(
      () =>
        tmsLoadingApi.updatePlan(plan.id, {
          zoneCode: zoneForm.zoneCode,
          zoneName: zoneForm.zoneName,
          assignedToName: zoneForm.assignedToName,
          priority: zoneForm.priority,
        }),
      'Zone & assignment saved',
    )
  }

  async function onScan(event: FormEvent) {
    event.preventDefault()
    if (!planId || !barcode.trim()) return
    setBusy(true)
    try {
      const result = await tmsLoadingApi.scan(planId, barcode.trim(), 1)
      toast.success(`Scan ${result.result}: ${result.barcode}`)
      setBarcode('')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Scan failed'))
    } finally {
      setBusy(false)
    }
  }

  async function addShipment(event: FormEvent) {
    event.preventDefault()
    if (!planId || !addShipmentId) return
    await run(
      () => tmsLoadingApi.addLine(planId, { shipmentId: addShipmentId }),
      'Shipment added to plan',
    )
    setAddShipmentId('')
  }

  async function moveLine(lineId: string, dir: -1 | 1) {
    if (!planId) return
    const ordered = [...lines].sort((a, b) => a.loadSequence - b.loadSequence)
    const idx = ordered.findIndex((l) => l.id === lineId)
    const swap = idx + dir
    if (idx < 0 || swap < 0 || swap >= ordered.length) return
    const ids = ordered.map((l) => l.id)
    ;[ids[idx], ids[swap]] = [ids[swap], ids[idx]]
    await run(() => tmsLoadingApi.reorderLines(planId, ids), 'Sequence updated')
  }

  async function createDisc(event: FormEvent) {
    event.preventDefault()
    if (!planId) return
    await run(
      () =>
        tmsLoadingApi.createDiscrepancy(planId, {
          lineId: discForm.lineId || null,
          discrepancyType: discForm.discrepancyType,
          expectedQty: discForm.expectedQty ? Number(discForm.expectedQty) : undefined,
          actualQty: discForm.actualQty ? Number(discForm.actualQty) : undefined,
          description: discForm.description.trim() || undefined,
        }),
      'Discrepancy logged',
    )
    setDiscForm({
      lineId: '',
      discrepancyType: 'SHORT',
      expectedQty: '',
      actualQty: '',
      description: '',
    })
  }

  async function reportReturn(event: FormEvent) {
    event.preventDefault()
    if (!plan) return
    await run(
      () =>
        tmsLoadingApi.createReturn({
          organisationId: plan.organisationId,
          tripId: plan.tripId,
          planId: plan.id,
          shipmentId: returnForm.shipmentId || null,
          reason: returnForm.reason.trim() || 'Return goods',
          quantity: Number(returnForm.quantity) || 1,
        }),
      'Return reported',
    )
    setReturnForm({ reason: '', quantity: '1', shipmentId: '' })
  }

  if (loading) return <LoadingState label="Loading plan…" />
  if (error || !plan) {
    return (
      <ErrorState message={error || 'Plan not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const openDisc = discrepancies.filter((d) => d.status === 'OPEN').length
  const workflow = [
    { key: 'READY', label: 'Plan', done: plan.status !== 'DRAFT' },
    { key: 'PREPARED', label: 'Prepared', done: !!plan.startedAt || plan.status === 'READY' },
    { key: 'IN_PROGRESS', label: 'Loading', done: !!plan.startedAt },
    { key: 'VALIDATED', label: 'Validate', done: !!plan.validatedAt },
    { key: 'AUTHORIZED', label: 'Authorize', done: !!plan.authorizedAt },
    { key: 'DEPARTED', label: 'Depart', done: !!plan.departedAt },
  ]

  return (
    <section className="space-y-5">
      <BackNav to="/tms/loading" label="Back to loading" />

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border bg-gradient-to-br from-muted/60 via-card to-card px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold text-muted-foreground">{plan.number}</p>
              <h1 className="font-display text-2xl font-semibold tracking-tight">Loading plan</h1>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{plan.status.replaceAll('_', ' ')}</Badge>
                <Badge variant="outline">{plan.priority}</Badge>
                <Badge variant={plan.capacityOk ? 'success' : 'destructive'}>
                  Capacity {plan.capacityOk ? 'OK' : 'over limit'}
                </Badge>
                {openDisc > 0 ? (
                  <Badge variant="warning">{openDisc} open discrepancies</Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                Trip{' '}
                <Link to={`/tms/trips/${plan.tripId}`} className="text-primary hover:underline">
                  {trip?.number || plan.tripId.slice(0, 8)}
                </Link>
                {trip ? ` · ${trip.status.replaceAll('_', ' ')}` : ''}
                {vehicle ? (
                  <>
                    {' · '}
                    <Link
                      to={`/tms/vehicles/${vehicle.id}`}
                      className="text-primary hover:underline"
                    >
                      {vehicle.code} {vehicle.plateNumber}
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
            <Can any={[TmsPermissions.DISPATCH]}>
              <div className="flex flex-wrap gap-2">
                {(plan.status === 'DRAFT' || plan.status === 'READY') && (
                  <ShadcnButton
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => tmsLoadingApi.start(plan.id), 'Loading started')}
                  >
                    Start loading
                  </ShadcnButton>
                )}
                {plan.status === 'IN_PROGRESS' && (
                  <>
                    <ShadcnButton
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(() => tmsLoadingApi.validate(plan.id, false), 'Validated')
                      }
                    >
                      Validate
                    </ShadcnButton>
                    <ShadcnButton
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => tmsLoadingApi.validate(plan.id, true),
                          'Validated with shortages',
                        )
                      }
                    >
                      Validate w/ shortages
                    </ShadcnButton>
                  </>
                )}
                {plan.status === 'VALIDATED' && (
                  <ShadcnButton
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(() => tmsLoadingApi.authorize(plan.id), 'Dispatch authorized')
                    }
                  >
                    <ShieldCheck className="mr-1.5 size-4" />
                    Authorize dispatch
                  </ShadcnButton>
                )}
                {(plan.status === 'AUTHORIZED' || plan.status === 'VALIDATED') && (
                  <ShadcnButton
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => tmsLoadingApi.depart(plan.id), 'Departed')}
                  >
                    <Truck className="mr-1.5 size-4" />
                    Confirm departure
                  </ShadcnButton>
                )}
                {plan.status === 'DEPARTED' && !plan.arrivedAt && (
                  <ShadcnButton
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(() => tmsLoadingApi.arrive(plan.id), 'Arrival confirmed')
                    }
                  >
                    Confirm arrival
                  </ShadcnButton>
                )}
                {plan.status === 'DEPARTED' && (
                  <ShadcnButton
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          tmsLoadingApi.unload(plan.id, {
                            unloadedPackages: plan.loadedPackages,
                            unloadedPallets: plan.loadedPallets,
                          }),
                        'Unload confirmed',
                      )
                    }
                  >
                    <PackageCheck className="mr-1.5 size-4" />
                    Confirm unload
                  </ShadcnButton>
                )}
              </div>
            </Can>
          </div>

          <div className="mt-6 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {workflow.map((step) => (
              <div
                key={step.key}
                className={`rounded-lg border px-3 py-2 text-center text-xs font-medium ${
                  step.done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-border bg-background text-muted-foreground'
                }`}
              >
                {step.done ? <CheckCircle2 className="mx-auto mb-1 size-3.5" /> : null}
                {step.label}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Packages</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {plan.loadedPackages}/{plan.plannedPackages}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${loadProgress}%` }}
              />
            </div>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Weight (kg)</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {Number(plan.loadedWeightKg).toFixed(0)}
              <span className="text-sm font-normal text-muted-foreground">
                {' '}
                / {Number(plan.plannedWeightKg).toFixed(0)}
              </span>
            </p>
            {plan.vehicleMaxWeightKg != null ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Max {Number(plan.vehicleMaxWeightKg).toFixed(0)} kg
              </p>
            ) : null}
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Volume (m³)</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {Number(plan.loadedVolumeM3).toFixed(2)}
              <span className="text-sm font-normal text-muted-foreground">
                {' '}
                / {Number(plan.plannedVolumeM3).toFixed(2)}
              </span>
            </p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Zone / assignee</p>
            <p className="mt-1 font-medium">
              {plan.zoneCode || '—'} {plan.zoneName ? `· ${plan.zoneName}` : ''}
            </p>
            <p className="text-xs text-muted-foreground">{plan.assignedToName || 'Unassigned'}</p>
          </div>
        </div>
      </div>

      {editable ? (
        <SectionCard
          title="Zone & task assignment"
          description="Dock/bay zone and who is responsible for this load."
        >
          <Can any={[TmsPermissions.DISPATCH]}>
            <form onSubmit={saveZone} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Zone code">
                <Input
                  value={zoneForm.zoneCode}
                  onChange={(e) => setZoneForm((f) => ({ ...f, zoneCode: e.target.value }))}
                />
              </Field>
              <Field label="Zone name">
                <Input
                  value={zoneForm.zoneName}
                  onChange={(e) => setZoneForm((f) => ({ ...f, zoneName: e.target.value }))}
                />
              </Field>
              <Field label="Assigned loader / team">
                <Input
                  value={zoneForm.assignedToName}
                  onChange={(e) => setZoneForm((f) => ({ ...f, assignedToName: e.target.value }))}
                />
              </Field>
              <Field label="Plan priority">
                <Select
                  value={zoneForm.priority}
                  onChange={(e) =>
                    setZoneForm((f) => ({ ...f, priority: e.target.value as TmsPriority }))
                  }
                  options={PRIORITY_OPTS}
                />
              </Field>
              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" loading={busy} variant="secondary">
                  Save assignment
                </Button>
              </div>
            </form>
          </Can>
        </SectionCard>
      ) : null}

      {plan.status === 'IN_PROGRESS' ? (
        <SectionCard
          title="Barcode scanning"
          description="Scan shipment number / barcode to confirm loaded quantity."
        >
          <Can any={[TmsPermissions.DISPATCH]}>
            <form onSubmit={onScan} className="flex flex-wrap items-end gap-3">
              <Field label="Barcode / shipment #" className="min-w-[16rem] flex-1">
                <Input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Scan or type…"
                  autoFocus
                />
              </Field>
              <Button type="submit" loading={busy} className="gap-1.5">
                <ScanBarcode className="size-4" />
                Scan
              </Button>
            </form>
          </Can>
        </SectionCard>
      ) : null}

      <SectionCard
        title="Shipment selection & loading sequence"
        description="Add shipments, set load priority, and reorder the loading sequence."
        flush
        headerAction={
          editable ? (
            <Can any={[TmsPermissions.DISPATCH]}>
              <form onSubmit={addShipment} className="flex flex-wrap items-end gap-2">
                <Select
                  value={addShipmentId}
                  onChange={(e) => setAddShipmentId(e.target.value)}
                  options={[
                    { value: '', label: 'Add shipment…' },
                    ...addableShipments.map((s) => ({
                      value: s.id,
                      label: `${s.number} · ${s.packageCount} pkg`,
                    })),
                  ]}
                />
                <ShadcnButton type="submit" size="sm" disabled={busy || !addShipmentId} className="gap-1">
                  <Plus className="size-3.5" />
                  Add
                </ShadcnButton>
              </form>
            </Can>
          ) : null
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Seq</TableHead>
              <TableHead>Shipment</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Planned</TableHead>
              <TableHead>Loaded</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-40" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                  No shipments on this plan — add one above
                </TableCell>
              </TableRow>
            ) : (
              lines.map((line, index) => (
                <TableRow key={line.id}>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <span className="font-mono tabular-nums text-sm">{line.loadSequence}</span>
                      {editable ? (
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <div className="flex flex-col">
                            <ShadcnButton
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="size-6"
                              disabled={busy || index === 0}
                              onClick={() => void moveLine(line.id, -1)}
                            >
                              <ArrowUp className="size-3" />
                            </ShadcnButton>
                            <ShadcnButton
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="size-6"
                              disabled={busy || index === lines.length - 1}
                              onClick={() => void moveLine(line.id, 1)}
                            >
                              <ArrowDown className="size-3" />
                            </ShadcnButton>
                          </div>
                        </Can>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{line.shipmentNumber}</div>
                    <div className="font-mono text-xs text-muted-foreground">{line.barcode}</div>
                  </TableCell>
                  <TableCell>
                    {editable ? (
                      <Can any={[TmsPermissions.DISPATCH]}>
                        <Select
                          value={line.loadPriority}
                          onChange={(e) =>
                            void run(
                              () =>
                                tmsLoadingApi.updateLine(line.id, {
                                  loadPriority: e.target.value as TmsPriority,
                                }),
                              'Priority updated',
                            )
                          }
                          options={PRIORITY_OPTS}
                        />
                      </Can>
                    ) : (
                      <Badge variant="outline">{line.loadPriority}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums text-sm">
                    {line.plannedPackages} pkg · {Number(line.plannedWeightKg).toFixed(0)} kg
                  </TableCell>
                  <TableCell className="tabular-nums text-sm">
                    {line.loadedPackages} pkg · {Number(line.loadedWeightKg).toFixed(0)} kg
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        line.lineStatus === 'LOADED'
                          ? 'success'
                          : line.lineStatus === 'MISSING' || line.lineStatus === 'DISCREPANCY'
                            ? 'warning'
                            : 'secondary'
                      }
                    >
                      {line.lineStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {plan.status === 'IN_PROGRESS' && line.lineStatus !== 'LOADED' ? (
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <ShadcnButton
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () => tmsLoadingApi.confirmLine(plan.id, line.id),
                                `${line.shipmentNumber} loaded`,
                              )
                            }
                          >
                            Confirm
                          </ShadcnButton>
                        </Can>
                      ) : null}
                      {plan.status === 'DEPARTED' ? (
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <ShadcnButton
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () =>
                                  tmsLoadingApi.unload(plan.id, {
                                    shipmentId: line.shipmentId,
                                    unloadedPackages: line.loadedPackages,
                                    unloadedPallets: line.loadedPallets,
                                  }),
                                `${line.shipmentNumber} unloaded`,
                              )
                            }
                          >
                            Unload
                          </ShadcnButton>
                        </Can>
                      ) : null}
                      {editable ? (
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <ShadcnButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 text-destructive"
                            disabled={busy}
                            onClick={() =>
                              void run(() => tmsLoadingApi.removeLine(line.id), 'Shipment removed')
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </ShadcnButton>
                        </Can>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Recent scans" flush>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Barcode</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Result</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scans.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-16 text-center text-muted-foreground">
                    No scans yet
                  </TableCell>
                </TableRow>
              ) : (
                scans.slice(0, 12).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">{s.barcode}</TableCell>
                    <TableCell className="tabular-nums">{s.scannedQty}</TableCell>
                    <TableCell>
                      <Badge variant={s.result === 'OK' ? 'success' : 'warning'}>{s.result}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(s.scannedAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </SectionCard>

        <SectionCard title="Discrepancies" flush>
          <div className="space-y-3 p-4">
            <Can any={[TmsPermissions.DISPATCH]}>
              {plan.status === 'IN_PROGRESS' || plan.status === 'VALIDATED' ? (
                <form onSubmit={createDisc} className="grid gap-2 rounded-lg border bg-muted/20 p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Field label="Line">
                      <Select
                        value={discForm.lineId}
                        onChange={(e) => setDiscForm((f) => ({ ...f, lineId: e.target.value }))}
                        options={[
                          { value: '', label: 'Optional line…' },
                          ...lines.map((l) => ({
                            value: l.id,
                            label: `${l.loadSequence}. ${l.shipmentNumber}`,
                          })),
                        ]}
                      />
                    </Field>
                    <Field label="Type">
                      <Select
                        value={discForm.discrepancyType}
                        onChange={(e) =>
                          setDiscForm((f) => ({
                            ...f,
                            discrepancyType: e.target.value as TmsLoadingDiscrepancyType,
                          }))
                        }
                        options={[
                          { value: 'SHORT', label: 'Short' },
                          { value: 'OVER', label: 'Over' },
                          { value: 'MISSING', label: 'Missing' },
                          { value: 'DAMAGED', label: 'Damaged' },
                          { value: 'WRONG', label: 'Wrong' },
                        ]}
                      />
                    </Field>
                    <Field label="Expected qty">
                      <Input
                        value={discForm.expectedQty}
                        onChange={(e) => setDiscForm((f) => ({ ...f, expectedQty: e.target.value }))}
                        inputMode="numeric"
                      />
                    </Field>
                    <Field label="Actual qty">
                      <Input
                        value={discForm.actualQty}
                        onChange={(e) => setDiscForm((f) => ({ ...f, actualQty: e.target.value }))}
                        inputMode="numeric"
                      />
                    </Field>
                  </div>
                  <Field label="Description">
                    <Input
                      value={discForm.description}
                      onChange={(e) => setDiscForm((f) => ({ ...f, description: e.target.value }))}
                    />
                  </Field>
                  <Button type="submit" size="sm" variant="secondary" loading={busy}>
                    Log discrepancy
                  </Button>
                </form>
              ) : null}
            </Can>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Expected / actual</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {discrepancies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-16 text-center text-muted-foreground">
                    No discrepancies
                  </TableCell>
                </TableRow>
              ) : (
                discrepancies.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <div className="font-medium">{d.discrepancyType}</div>
                      <div className="text-xs text-muted-foreground">{d.description}</div>
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {d.expectedQty} / {d.actualQty}
                    </TableCell>
                    <TableCell>
                      <Badge variant={d.status === 'OPEN' ? 'warning' : 'outline'}>{d.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {d.status === 'OPEN' ? (
                        <Can any={[TmsPermissions.DISPATCH]}>
                          <div className="flex gap-1">
                            <ShadcnButton
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                void run(
                                  () => tmsLoadingApi.resolveDiscrepancy(d.id, 'RESOLVED'),
                                  'Resolved',
                                )
                              }
                            >
                              Resolve
                            </ShadcnButton>
                            <ShadcnButton
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                void run(
                                  () => tmsLoadingApi.resolveDiscrepancy(d.id, 'WAIVED'),
                                  'Waived',
                                )
                              }
                            >
                              Waive
                            </ShadcnButton>
                          </div>
                        </Can>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Return goods">
          <Can any={[TmsPermissions.DISPATCH]}>
            <form onSubmit={reportReturn} className="grid gap-3">
              <Field label="Shipment (optional)">
                <Select
                  value={returnForm.shipmentId}
                  onChange={(e) => setReturnForm((f) => ({ ...f, shipmentId: e.target.value }))}
                  options={[
                    { value: '', label: 'Any / unspecified' },
                    ...lines.map((l) => ({
                      value: l.shipmentId,
                      label: l.shipmentNumber,
                    })),
                  ]}
                />
              </Field>
              <Field label="Reason">
                <Textarea
                  value={returnForm.reason}
                  onChange={(e) => setReturnForm((f) => ({ ...f, reason: e.target.value }))}
                  rows={2}
                  placeholder="Damaged, refused, excess…"
                />
              </Field>
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Qty" className="w-28">
                  <Input
                    value={returnForm.quantity}
                    onChange={(e) => setReturnForm((f) => ({ ...f, quantity: e.target.value }))}
                    inputMode="numeric"
                  />
                </Field>
                <Button type="submit" variant="secondary" loading={busy}>
                  Report return
                </Button>
              </div>
            </form>
          </Can>
          <Separator className="my-4" />
          <p className="text-sm text-muted-foreground">
            Advance returns (In transit → Received → Closed) from the Loading hub Returns tab.
          </p>
        </SectionCard>

        <SectionCard title="Unload history" flush>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Shipment</TableHead>
                <TableHead>Packages</TableHead>
                <TableHead>Pallets</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {unloads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-16 text-center text-muted-foreground">
                    No unload confirmations yet
                  </TableCell>
                </TableRow>
              ) : (
                unloads.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(u.confirmedAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {u.shipmentId
                        ? lines.find((l) => l.shipmentId === u.shipmentId)?.shipmentNumber
                          || u.shipmentId.slice(0, 8)
                        : 'Full load'}
                    </TableCell>
                    <TableCell className="tabular-nums">{u.unloadedPackages}</TableCell>
                    <TableCell className="tabular-nums">{u.unloadedPallets}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </SectionCard>
      </div>
    </section>
  )
}
