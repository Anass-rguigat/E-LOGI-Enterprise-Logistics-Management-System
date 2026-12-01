import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Plus, Trash2, Wrench } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { BackNav } from '@/shared/components/BackNav'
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
  tmsMaintenanceApi,
  tmsVehiclesApi,
  type TmsMaintOrderStatus,
  type TmsMaintenanceOrder,
  type TmsMaintenancePart,
  type TmsVehicle,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

function fmtMoney(v: number | null | undefined, currency = 'MAD') {
  if (v == null) return '—'
  return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
}

const NEXT: Partial<Record<TmsMaintOrderStatus, TmsMaintOrderStatus[]>> = {
  REQUESTED: ['APPROVED', 'IN_PROGRESS', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
}

export function TmsMaintenanceOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const auth = useAuth()
  const toast = useToast()
  const [order, setOrder] = useState<TmsMaintenanceOrder | null>(null)
  const [parts, setParts] = useState<TmsMaintenancePart[]>([])
  const [vehicle, setVehicle] = useState<TmsVehicle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [partOpen, setPartOpen] = useState(false)
  const [savingPart, setSavingPart] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [partForm, setPartForm] = useState({
    partName: '',
    partCode: '',
    quantity: '1',
    unitCost: '0',
  })

  const load = useCallback(async () => {
    if (!orderId) return
    setLoading(true)
    setError(null)
    try {
      const o = await tmsMaintenanceApi.getOrder(orderId)
      const [p, v] = await Promise.all([
        tmsMaintenanceApi.listParts(orderId),
        tmsVehiclesApi.get(o.vehicleId),
      ])
      setOrder(o)
      setParts(p)
      setVehicle(v)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load order'))
    } finally {
      setLoading(false)
    }
  }, [auth, orderId])

  useEffect(() => {
    void load()
  }, [load])

  async function advance(status: TmsMaintOrderStatus) {
    if (!orderId) return
    setAdvancing(true)
    try {
      await tmsMaintenanceApi.advanceOrder(orderId, status)
      toast.success(`Status → ${status.replaceAll('_', ' ')}`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Advance failed'))
    } finally {
      setAdvancing(false)
    }
  }

  async function addPart(event: FormEvent) {
    event.preventDefault()
    if (!orderId || !partForm.partName.trim()) {
      toast.danger('Part name is required')
      return
    }
    setSavingPart(true)
    try {
      await tmsMaintenanceApi.addPart(orderId, {
        partName: partForm.partName.trim(),
        partCode: partForm.partCode.trim() || undefined,
        quantity: Number(partForm.quantity) || 1,
        unitCost: Number(partForm.unitCost) || 0,
      })
      toast.success('Spare part added')
      setPartForm({ partName: '', partCode: '', quantity: '1', unitCost: '0' })
      setPartOpen(false)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not add part'))
    } finally {
      setSavingPart(false)
    }
  }

  async function removePart(id: string) {
    try {
      await tmsMaintenanceApi.removePart(id)
      toast.success('Part removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  if (loading) return <LoadingState label="Loading order…" />
  if (error || !order) {
    return (
      <ErrorState message={error || 'Order not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const nextStatuses = NEXT[order.status] || []
  const terminal = order.status === 'COMPLETED' || order.status === 'CANCELLED'

  return (
    <section className="space-y-5">
      <BackNav to="/tms/maintenance" label="Back to maintenance" />

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border bg-gradient-to-br from-muted/60 via-card to-card px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex gap-4">
              <div className="flex size-14 items-center justify-center rounded-xl border bg-background shadow-sm">
                <Wrench className="size-6 text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <p className="font-mono text-xs font-semibold text-muted-foreground">{order.number}</p>
                <h1 className="font-display text-2xl font-semibold tracking-tight">{order.title}</h1>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{order.orderType}</Badge>
                  <Badge variant="outline">{order.status.replaceAll('_', ' ')}</Badge>
                  <Badge variant="outline">{order.priority}</Badge>
                  {order.vehicleWasImmobilized ? (
                    <Badge variant="warning">Vehicle immobilized</Badge>
                  ) : null}
                </div>
                <p className="text-sm text-muted-foreground">
                  {vehicle ? (
                    <Link to={`/tms/vehicles/${vehicle.id}`} className="text-primary hover:underline">
                      {vehicle.code} · {vehicle.plateNumber}
                    </Link>
                  ) : (
                    '—'
                  )}
                  {vehicle ? ` · Ops ${vehicle.operationalStatus.replaceAll('_', ' ')}` : ''}
                </p>
              </div>
            </div>
            <Can any={[TmsPermissions.FLEET_MANAGE]}>
              <div className="flex flex-wrap gap-2">
                {nextStatuses.map((s) => (
                  <ShadcnButton
                    key={s}
                    type="button"
                    variant={s === 'CANCELLED' ? 'outline' : s === 'COMPLETED' ? 'default' : 'secondary'}
                    disabled={advancing}
                    onClick={() => void advance(s)}
                  >
                    {s === 'IN_PROGRESS'
                      ? 'Start work'
                      : s === 'COMPLETED'
                        ? 'Complete & return to service'
                        : s === 'APPROVED'
                          ? 'Approve'
                          : 'Cancel'}
                  </ShadcnButton>
                ))}
              </div>
            </Can>
          </div>
        </div>
        <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Labor</p>
            <p className="mt-1 font-display text-xl font-semibold">{fmtMoney(order.laborCost, order.currency)}</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Parts</p>
            <p className="mt-1 font-display text-xl font-semibold">{fmtMoney(order.partsCost, order.currency)}</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Other</p>
            <p className="mt-1 font-display text-xl font-semibold">{fmtMoney(order.otherCost, order.currency)}</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Total cost</p>
            <p className="mt-1 font-display text-xl font-semibold">{fmtMoney(order.totalCost, order.currency)}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Order details">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Vendor</dt>
              <dd className="font-medium">{order.vendorName || '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Odometer</dt>
              <dd className="font-medium tabular-nums">{order.odometerAtService ?? '—'} km</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Requested</dt>
              <dd>{new Date(order.requestedAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Completed</dt>
              <dd>{order.completedAt ? new Date(order.completedAt).toLocaleString() : '—'}</dd>
            </div>
          </dl>
          {order.description ? (
            <>
              <Separator />
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">{order.description}</p>
            </>
          ) : null}
        </SectionCard>

        <SectionCard title="Immobilization & return to service">
          <p className="text-sm text-muted-foreground">
            Starting or creating with immobilization sets the vehicle to Maintenance (not assignable).
            Completing or cancelling the last open immobilizing order returns it to Available.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={order.immobilizeVehicle ? 'warning' : 'outline'}>
              Immobilize flag: {order.immobilizeVehicle ? 'Yes' : 'No'}
            </Badge>
            <Badge variant={order.vehicleWasImmobilized ? 'warning' : 'outline'}>
              Applied: {order.vehicleWasImmobilized ? 'Yes' : 'No'}
            </Badge>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Spare parts tracking"
        description="Parts used on this order feed the parts cost total."
        headerAction={
          !terminal ? (
            <Can any={[TmsPermissions.FLEET_MANAGE]}>
              <Dialog open={partOpen} onOpenChange={setPartOpen}>
                <DialogTrigger asChild>
                  <ShadcnButton type="button" size="sm" className="gap-1.5">
                    <Plus className="size-4" />
                    Add part
                  </ShadcnButton>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add spare part</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={addPart} className="grid gap-3">
                    <Field label="Part name" required>
                      <Input
                        value={partForm.partName}
                        onChange={(e) => setPartForm((f) => ({ ...f, partName: e.target.value }))}
                      />
                    </Field>
                    <Field label="Part code">
                      <Input
                        value={partForm.partCode}
                        onChange={(e) => setPartForm((f) => ({ ...f, partCode: e.target.value }))}
                      />
                    </Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Quantity">
                        <Input
                          value={partForm.quantity}
                          onChange={(e) => setPartForm((f) => ({ ...f, quantity: e.target.value }))}
                          inputMode="decimal"
                        />
                      </Field>
                      <Field label="Unit cost">
                        <Input
                          value={partForm.unitCost}
                          onChange={(e) => setPartForm((f) => ({ ...f, unitCost: e.target.value }))}
                          inputMode="decimal"
                        />
                      </Field>
                    </div>
                    <DialogFooter>
                      <ShadcnButton type="button" variant="outline" onClick={() => setPartOpen(false)}>
                        Cancel
                      </ShadcnButton>
                      <Button type="submit" loading={savingPart}>
                        Save part
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </Can>
          ) : null
        }
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Part</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Total</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {parts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                  No spare parts logged
                </TableCell>
              </TableRow>
            ) : (
              parts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.partName}</TableCell>
                  <TableCell className="font-mono text-xs">{p.partCode || '—'}</TableCell>
                  <TableCell className="tabular-nums">{p.quantity}</TableCell>
                  <TableCell className="tabular-nums">{fmtMoney(p.unitCost, order.currency)}</TableCell>
                  <TableCell className="tabular-nums">{fmtMoney(p.totalCost, order.currency)}</TableCell>
                  <TableCell>
                    {!terminal ? (
                      <Can any={[TmsPermissions.FLEET_MANAGE]}>
                        <ShadcnButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive"
                          onClick={() => void removePart(p.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </ShadcnButton>
                      </Can>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </SectionCard>

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Parts lines" value={parts.length} />
        <KpiCard label="Parts cost" value={fmtMoney(order.partsCost, order.currency)} />
        <KpiCard label="Order total" value={fmtMoney(order.totalCost, order.currency)} />
      </div>
    </section>
  )
}
