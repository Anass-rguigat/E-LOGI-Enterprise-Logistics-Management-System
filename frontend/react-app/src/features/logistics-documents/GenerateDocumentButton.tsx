import { useEffect, useMemo, useState } from 'react'
import { FilePlus2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { receptionsApi } from '../reception/reception.api'
import { warehouseMovementsApi } from '../movement/movement.api'
import { inventoryCountsApi } from '../count/count.api'
import { warehouseTasksApi } from '../task/task.api'
import {
  tmsIncidentsApi,
  tmsLoadingApi,
  tmsRequestsApi,
  tmsShipmentsApi,
  tmsTripsApi,
} from '../tms/tms.api'
import { Button, useToast } from '../../shared/ui'
import { LogisticsDocumentPermissions } from './logisticsDocuments.permissions'
import { logisticsDocumentsApi } from './logisticsDocuments.api'
import { operationStatusLabel, sourceTypeLabel } from './logisticsDocuments.labels'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const KIND_SOURCE_TYPES: Record<string, string[]> = {
  GOODS_RECEPTION: ['RECEPTION'],
  RECEPTION_DISCREPANCY: ['RECEPTION'],
  STOCK_TRANSFER: ['WAREHOUSE_MOVEMENT', 'STOCK_MOVEMENT_QUERY'],
  INTERNAL_MOVEMENT: ['WAREHOUSE_MOVEMENT', 'STOCK_MOVEMENT_QUERY'],
  STOCK_MOVEMENT_REPORT: ['WAREHOUSE_MOVEMENT', 'STOCK_MOVEMENT_QUERY'],
  INVENTORY_ADJUSTMENT: ['WAREHOUSE_MOVEMENT', 'STOCK_MOVEMENT_QUERY'],
  PICKING_LIST: ['WAREHOUSE_MOVEMENT', 'WAREHOUSE_TASK'],
  PACKING_LIST: ['WAREHOUSE_MOVEMENT', 'WAREHOUSE_TASK'],
  INVENTORY_COUNT_SHEET: ['INVENTORY_COUNT'],
  TRANSPORT_ORDER: ['TMS_REQUEST', 'TMS_TRIP'],
  TRANSPORT_DOCUMENT: ['TMS_REQUEST', 'TMS_TRIP'],
  TRIP_SHEET: ['TMS_TRIP'],
  SHIPMENT: ['TMS_SHIPMENT'],
  LOADING_MANIFEST: ['TMS_LOADING_PLAN'],
  DISPATCH_NOTE: ['TMS_LOADING_PLAN'],
  DELIVERY_NOTE: ['TMS_TRIP', 'TMS_SHIPMENT'],
  POD: ['TMS_TRIP', 'TMS_SHIPMENT'],
  DELIVERY_RECEIPT: ['TMS_TRIP', 'TMS_SHIPMENT'],
  RETURN_DELIVERY: ['TMS_RETURN'],
  TRANSPORT_INCIDENT: ['TMS_INCIDENT'],
}

const ALL_SOURCE_TYPES = [
  'RECEPTION',
  'WAREHOUSE_MOVEMENT',
  'INVENTORY_COUNT',
  'WAREHOUSE_TASK',
  'TMS_REQUEST',
  'TMS_TRIP',
  'TMS_SHIPMENT',
  'TMS_LOADING_PLAN',
  'TMS_RETURN',
  'TMS_INCIDENT',
  'STOCK_MOVEMENT_QUERY',
] as const

type SourceOption = { value: string; label: string }

type Props = {
  onCreated?: (documentId: string) => void
}

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object') {
    const obj = data as { content?: T[]; items?: T[] }
    if (Array.isArray(obj.content)) return obj.content
    if (Array.isArray(obj.items)) return obj.items
  }
  return []
}

function optionLabel(number: string | undefined, id: string, parts: Array<string | null | undefined>) {
  const head = number || id.slice(0, 8)
  const tail = parts.filter(Boolean).join(' · ')
  return tail ? `${head} · ${tail}` : head
}

async function loadSourceOptions(sourceType: string, organisationId: string): Promise<SourceOption[]> {
  switch (sourceType) {
    case 'RECEPTION': {
      const rows = asList<{ id: string; number?: string; status?: string }>(
        await receptionsApi.list({}),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status)]),
      }))
    }
    case 'WAREHOUSE_MOVEMENT': {
      const rows = asList<{
        id: string
        number?: string
        movementType?: string
        status?: string
      }>(await warehouseMovementsApi.list({}))
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [
          r.movementType ? operationStatusLabel(r.movementType) : null,
          operationStatusLabel(r.status),
        ]),
      }))
    }
    case 'INVENTORY_COUNT': {
      const rows = asList<{ id: string; number?: string; status?: string }>(
        await inventoryCountsApi.list({}),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status)]),
      }))
    }
    case 'WAREHOUSE_TASK': {
      const rows = asList<{ id: string; number?: string; title?: string; taskType?: string }>(
        await warehouseTasksApi.list({}),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [
          r.taskType ? operationStatusLabel(r.taskType) : null,
          r.title,
        ]),
      }))
    }
    case 'TMS_REQUEST': {
      const rows = asList<{ id: string; number?: string; status?: string; title?: string }>(
        await tmsRequestsApi.list({ organisationId }),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status), r.title]),
      }))
    }
    case 'TMS_TRIP': {
      const rows = asList<{ id: string; number?: string; status?: string }>(
        await tmsTripsApi.list({ organisationId }),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status)]),
      }))
    }
    case 'TMS_SHIPMENT': {
      const rows = asList<{ id: string; number?: string; status?: string; customerReference?: string }>(
        await tmsShipmentsApi.list({ organisationId }),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status), r.customerReference]),
      }))
    }
    case 'TMS_LOADING_PLAN': {
      const rows = asList<{ id: string; number?: string; status?: string; tripNumber?: string }>(
        await tmsLoadingApi.listPlans({ organisationId }),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [r.tripNumber, operationStatusLabel(r.status)]),
      }))
    }
    case 'TMS_RETURN': {
      const rows = asList<{ id: string; number?: string; status?: string; reason?: string }>(
        await tmsLoadingApi.listReturns({ organisationId }),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status), r.reason]),
      }))
    }
    case 'TMS_INCIDENT': {
      const rows = asList<{ id: string; number?: string; status?: string; title?: string }>(
        await tmsIncidentsApi.list({ organisationId }),
      )
      return rows.map((r) => ({
        value: r.id,
        label: optionLabel(r.number, r.id, [operationStatusLabel(r.status), r.title]),
      }))
    }
    case 'STOCK_MOVEMENT_QUERY':
      return [
        {
          value: organisationId,
          label: 'Synthèse des mouvements de stock (organisation)',
        },
      ]
    default:
      return []
  }
}

export function GenerateDocumentButton({ onCreated }: Props) {
  const auth = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [kinds, setKinds] = useState<Array<{ code: string; title: string }>>([])
  const [kind, setKind] = useState('')
  const [sourceType, setSourceType] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [sourceOptions, setSourceOptions] = useState<SourceOption[]>([])
  const [loadingSources, setLoadingSources] = useState(false)
  const [forceNew, setForceNew] = useState(false)
  const [busy, setBusy] = useState(false)

  const allowedSourceTypes = useMemo(() => {
    if (!kind) return [...ALL_SOURCE_TYPES]
    return KIND_SOURCE_TYPES[kind] ?? [...ALL_SOURCE_TYPES]
  }, [kind])

  useEffect(() => {
    if (!open) return
    void logisticsDocumentsApi.kinds().then(setKinds).catch(() => setKinds([]))
  }, [open])

  useEffect(() => {
    if (!kind) return
    const allowed = KIND_SOURCE_TYPES[kind] ?? []
    if (allowed.length === 1) {
      setSourceType(allowed[0])
    } else if (sourceType && !allowed.includes(sourceType)) {
      setSourceType('')
      setSourceId('')
      setSourceOptions([])
    }
  }, [kind, sourceType])

  useEffect(() => {
    if (!open || !sourceType) {
      setSourceOptions([])
      setSourceId('')
      return
    }
    let cancelled = false
    setLoadingSources(true)
    setSourceId('')
    void organisationApi
      .get()
      .then((org) => loadSourceOptions(sourceType, org.id))
      .then((opts) => {
        if (cancelled) return
        setSourceOptions(opts)
        if (opts.length === 1) setSourceId(opts[0].value)
      })
      .catch((err) => {
        if (cancelled) return
        setSourceOptions([])
        toast.danger(auth.problemMessage(err, 'Impossible de charger les enregistrements source'))
      })
      .finally(() => {
        if (!cancelled) setLoadingSources(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, sourceType, auth, toast])

  async function submit() {
    if (!kind || !sourceType || !sourceId) {
      toast.danger('Type de document, type de source et enregistrement sont requis')
      return
    }
    setBusy(true)
    try {
      const org = await organisationApi.get()
      const created = await logisticsDocumentsApi.generate({
        organisationId: org.id,
        documentKind: kind,
        sourceEntityType: sourceType,
        sourceEntityId: sourceId,
        forceNewVersion: forceNew,
      })
      toast.success(`Document ${created.number} généré`)
      setOpen(false)
      setKind('')
      setSourceType('')
      setSourceId('')
      setForceNew(false)
      onCreated?.(created.id)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Échec de la génération'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Can permission={LogisticsDocumentPermissions.GENERATE}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" size="sm">
            <FilePlus2 className="mr-2 h-4 w-4" />
            Générer un document
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Générer un document</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1">
              <Label>Type de document</Label>
              <Select
                value={kind}
                onValueChange={(v) => {
                  setKind(v)
                  setSourceId('')
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choisir un type" />
                </SelectTrigger>
                <SelectContent>
                  {kinds.map((k) => (
                    <SelectItem key={k.code} value={k.code}>
                      {k.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label>Type de source</Label>
              <Select
                value={sourceType}
                onValueChange={(v) => {
                  setSourceType(v)
                  setSourceId('')
                }}
                disabled={!kind}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={kind ? 'Choisir une source' : 'Choisir d’abord le type de document'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {allowedSourceTypes.map((s) => (
                    <SelectItem key={s} value={s}>
                      {sourceTypeLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label>Enregistrement source</Label>
              <Select
                value={sourceId}
                onValueChange={setSourceId}
                disabled={!sourceType || loadingSources || sourceOptions.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      !sourceType
                        ? 'Choisir d’abord le type de source'
                        : loadingSources
                          ? 'Chargement…'
                          : sourceOptions.length === 0
                            ? 'Aucun enregistrement'
                            : 'Sélectionner un enregistrement'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {sourceOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={forceNew}
                onChange={(e) => setForceNew(e.target.checked)}
              />
              Forcer une nouvelle version
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Annuler
            </Button>
            <Button type="button" onClick={() => void submit()} disabled={busy || !sourceId}>
              Générer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Can>
  )
}
