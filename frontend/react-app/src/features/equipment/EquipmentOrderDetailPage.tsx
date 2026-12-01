import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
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
import {
  equipmentApi,
  equipmentMaintenanceApi,
  type EquipmentOrder,
  type EquipmentOrderStatus,
  type EquipmentPart,
  type WarehouseEquipment,
} from './equipment.api'
import { EquipmentPermissions } from './equipment.permissions'

const NEXT: Partial<Record<EquipmentOrderStatus, EquipmentOrderStatus[]>> = {
  REQUESTED: ['APPROVED', 'IN_PROGRESS', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
}

function fmtMoney(v: number | null | undefined, currency = 'MAD') {
  if (v == null) return '—'
  return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
}

export function EquipmentOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const auth = useAuth()
  const toast = useToast()
  const [order, setOrder] = useState<EquipmentOrder | null>(null)
  const [equipment, setEquipment] = useState<WarehouseEquipment | null>(null)
  const [parts, setParts] = useState<EquipmentPart[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [advancing, setAdvancing] = useState(false)
  const [partForm, setPartForm] = useState({ partName: '', quantity: '1', unitCost: '0' })

  const load = useCallback(async () => {
    if (!orderId) return
    setLoading(true)
    setError(null)
    try {
      const o = await equipmentMaintenanceApi.getOrder(orderId)
      const eq = await equipmentApi.get(o.equipmentId)
      setOrder(o)
      setParts(o.parts ?? [])
      setEquipment(eq)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load order'))
    } finally {
      setLoading(false)
    }
  }, [auth, orderId])

  useEffect(() => {
    void load()
  }, [load])

  async function advance(status: EquipmentOrderStatus) {
    if (!orderId) return
    setAdvancing(true)
    try {
      await equipmentMaintenanceApi.advanceOrder(orderId, status)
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
      toast.danger('Part name required')
      return
    }
    try {
      await equipmentMaintenanceApi.addPart(orderId, {
        partName: partForm.partName.trim(),
        quantity: Number(partForm.quantity) || 1,
        unitCost: Number(partForm.unitCost) || 0,
      })
      toast.success('Part added')
      setPartForm({ partName: '', quantity: '1', unitCost: '0' })
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not add part'))
    }
  }

  async function removePart(partId: string) {
    if (!orderId) return
    try {
      await equipmentMaintenanceApi.removePart(orderId, partId)
      toast.success('Part removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  if (loading) return <LoadingState label="Loading order…" />
  if (error || !order) {
    return (
      <ErrorState title="Order unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const next = NEXT[order.status] ?? []

  return (
    <div className="grid gap-6">
      <BackNav to="/equipment/maintenance" label="Maintenance" />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">
          {order.number} · {order.title}
        </h1>
        <Badge variant="secondary">{order.status.replaceAll('_', ' ')}</Badge>
        {equipment ? (
          <Link className="text-sm underline" to={`/equipment/${equipment.id}`}>
            {equipment.code}
          </Link>
        ) : null}
      </div>

      <SectionCard title="Costs">
        <p className="text-sm">
          Total {fmtMoney(order.totalCost, order.currency)} (labor {fmtMoney(order.laborCost, order.currency)}, parts{' '}
          {fmtMoney(order.partsCost, order.currency)})
        </p>
      </SectionCard>

      <Can permission={EquipmentPermissions.MAINTAIN}>
        {next.length > 0 ? (
          <SectionCard title="Advance status">
            <div className="flex flex-wrap gap-2">
              {next.map((s) => (
                <Button key={s} type="button" disabled={advancing} onClick={() => void advance(s)}>
                  → {s.replaceAll('_', ' ')}
                </Button>
              ))}
            </div>
          </SectionCard>
        ) : null}
      </Can>

      <SectionCard title="Spare parts">
        <Can permission={EquipmentPermissions.MAINTAIN}>
          <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={addPart}>
            <Field label="Part name">
              <Input
                value={partForm.partName}
                onChange={(e) => setPartForm((f) => ({ ...f, partName: e.target.value }))}
              />
            </Field>
            <Field label="Qty">
              <Input
                value={partForm.quantity}
                onChange={(e) => setPartForm((f) => ({ ...f, quantity: e.target.value }))}
              />
            </Field>
            <Field label="Unit cost">
              <Input
                value={partForm.unitCost}
                onChange={(e) => setPartForm((f) => ({ ...f, unitCost: e.target.value }))}
              />
            </Field>
            <Button type="submit">Add part</Button>
          </form>
        </Can>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Total</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {parts.map((p) => (
              <TableRow key={p.id}>
                <TableCell>{p.partName}</TableCell>
                <TableCell>{p.quantity}</TableCell>
                <TableCell>{fmtMoney(p.totalCost, order.currency)}</TableCell>
                <TableCell>
                  <Can permission={EquipmentPermissions.MAINTAIN}>
                    <Button type="button" variant="secondary" onClick={() => void removePart(p.id)}>
                      Remove
                    </Button>
                  </Can>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>
    </div>
  )
}