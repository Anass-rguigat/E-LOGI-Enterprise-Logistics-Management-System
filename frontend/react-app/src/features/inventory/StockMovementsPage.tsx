import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { inventoryApi, type StockMovement } from './inventory.api'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { BackNav } from '@/shared/components/BackNav'

function docLink(m: StockMovement): { to: string; label: string } | null {
  if (!m.documentType || !m.documentId) return null
  if (m.documentType === 'RECEPTION') {
    return { to: `/receptions/${m.documentId}`, label: `Reception ${m.documentId.slice(0, 8)}…` }
  }
  if (m.documentType === 'WAREHOUSE_MOVEMENT') {
    return {
      to: `/warehouse-movements/${m.documentId}`,
      label: `Movement ${m.documentId.slice(0, 8)}…`,
    }
  }
  if (m.documentType === 'INVENTORY_COUNT') {
    return { to: `/inventory-counts/${m.documentId}`, label: `Count ${m.documentId.slice(0, 8)}…` }
  }
  return null
}

export function StockMovementsPage() {
  const auth = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [rows, setRows] = useState<StockMovement[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState(searchParams.get('warehouseId') || '')
  const [productId, setProductId] = useState(searchParams.get('productId') || '')
  const [lotId, setLotId] = useState(searchParams.get('lotId') || '')
  const [serialId, setSerialId] = useState(searchParams.get('serialId') || '')
  const [movementType, setMovementType] = useState(searchParams.get('movementType') || '')
  const [documentType, setDocumentType] = useState(searchParams.get('documentType') || '')
  const [q, setQ] = useState(searchParams.get('q') || '')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadMeta = useCallback(async () => {
    try {
      const wh = await warehousesApi.list({ size: 100 })
      setWarehouses(wh.content)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (serialId) {
        setRows(await inventoryApi.traceSerial(serialId))
      } else if (lotId && !productId && !warehouseId) {
        setRows(await inventoryApi.traceLot(lotId))
      } else if (productId && !lotId && !warehouseId && !serialId) {
        setRows(await inventoryApi.traceProduct(productId))
      } else {
        setRows(
          await inventoryApi.movements({
            warehouseId: warehouseId || undefined,
            productId: productId || undefined,
            lotId: lotId || undefined,
            serialId: serialId || undefined,
            movementType: movementType || undefined,
            documentType: documentType || undefined,
            q: q || undefined,
          }),
        )
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load stock history'))
    } finally {
      setLoading(false)
    }
  }, [auth, documentType, lotId, movementType, productId, q, serialId, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const next = new URLSearchParams()
    if (warehouseId) next.set('warehouseId', warehouseId)
    if (productId) next.set('productId', productId)
    if (lotId) next.set('lotId', lotId)
    if (serialId) next.set('serialId', serialId)
    if (movementType) next.set('movementType', movementType)
    if (documentType) next.set('documentType', documentType)
    if (q) next.set('q', q)
    setSearchParams(next, { replace: true })
  }, [documentType, lotId, movementType, productId, q, serialId, setSearchParams, warehouseId])

  const columns = useMemo<ColumnDef<StockMovement>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'When',
        cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
      },
      { accessorKey: 'movementType', header: 'Type' },
      {
        id: 'route',
        header: 'Origin → Destination',
        cell: ({ row }) => {
          const from = row.original.fromLocationId
            ? `${row.original.fromLocationId.slice(0, 8)}…`
            : '—'
          const to = row.original.toLocationId
            ? `${row.original.toLocationId.slice(0, 8)}…`
            : '—'
          return `${from} → ${to}`
        },
      },
      {
        accessorKey: 'qty',
        header: 'Qty',
      },
      {
        id: 'lotSerial',
        header: 'Lot / Serial',
        cell: ({ row }) => {
          const lot = row.original.lotId ? `L ${row.original.lotId.slice(0, 8)}…` : '—'
          const serial = row.original.serialId
            ? `S ${row.original.serialId.slice(0, 8)}…`
            : ''
          return serial ? `${lot} / ${serial}` : lot
        },
      },
      {
        id: 'employee',
        header: 'Employee',
        cell: ({ row }) =>
          row.original.createdByEmployeeId
            ? `${row.original.createdByEmployeeId.slice(0, 8)}…`
            : '—',
      },
      {
        id: 'document',
        header: 'Document',
        cell: ({ row }) => {
          const link = docLink(row.original)
          if (!link) {
            return row.original.reference || row.original.documentType || '—'
          }
          return (
            <Link className="underline" to={link.to}>
              {link.label}
            </Link>
          )
        },
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => row.original.reason || '—',
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Stock history unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/inventory" label="Inventory" />
      <PageHeader
        title="Stock history"
        subtitle="Complete ledger trail — origin, destination, lot/serial, employee, documents."
      />

      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search reason / reference…"
        isFiltered={Boolean(
          q.trim() || warehouseId || productId || lotId || serialId || movementType || documentType,
        )}
        onReset={() => {
          setQ('')
          setWarehouseId('')
          setProductId('')
          setLotId('')
          setSerialId('')
          setMovementType('')
          setDocumentType('')
        }}
      >
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          aria-label="Warehouse"
        >
          <option value="">All warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <input
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value.trim())}
          aria-label="Product ID"
        />
        <input
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          placeholder="Lot ID"
          value={lotId}
          onChange={(e) => setLotId(e.target.value.trim())}
          aria-label="Lot ID"
        />
        <input
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          placeholder="Serial ID"
          value={serialId}
          onChange={(e) => setSerialId(e.target.value.trim())}
          aria-label="Serial ID"
        />
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={movementType}
          onChange={(e) => setMovementType(e.target.value)}
          aria-label="Movement type"
        >
          <option value="">All types</option>
          {[
            'RECEIPT',
            'MOVE',
            'PUTAWAY',
            'ADJUST',
            'TRANSFER_OUT',
            'TRANSFER_IN',
            'RESERVE',
            'RELEASE',
            'BLOCK',
            'UNBLOCK',
          ].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={documentType}
          onChange={(e) => setDocumentType(e.target.value)}
          aria-label="Document type"
        >
          <option value="">All documents</option>
          {['RECEPTION', 'WAREHOUSE_MOVEMENT', 'INVENTORY_COUNT'].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </FilterToolbar>

      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No movements"
        emptyMessage="Stock ledger entries will appear here after receipts, moves, and counts."
      />
    </div>
  )
}
