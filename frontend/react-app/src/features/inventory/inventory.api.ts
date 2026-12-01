import { apiClient } from '../../core/auth/apiClient'
import type {
  StockAlert,
  StockAllocation,
  StockBalance,
  StockLot,
  StockReservation,
  StockSerial,
  StockValuation,
} from '../../core/api/page.types'

export type StockMovement = {
  id: string
  movementType: string
  warehouseId: string
  productId: string
  lotId: string | null
  serialId: string | null
  fromLocationId: string | null
  toLocationId: string | null
  qty: number
  reason: string
  reference: string | null
  documentType: string | null
  documentId: string | null
  createdByUserId: string | null
  createdByEmployeeId: string | null
  createdAt: string
}

export const inventoryApi = {
  balances(opts: {
    warehouseId?: string
    locationId?: string
    productId?: string
    lotId?: string
  } = {}) {
    return apiClient
      .get<StockBalance[]>('/inventory/balances', {
        params: {
          warehouseId: opts.warehouseId || undefined,
          locationId: opts.locationId || undefined,
          productId: opts.productId || undefined,
          lotId: opts.lotId || undefined,
        },
      })
      .then((r) => r.data)
  },

  lots(opts: { q?: string; productId?: string; status?: string } = {}) {
    return apiClient
      .get<StockLot[]>('/inventory/lots', {
        params: {
          q: opts.q || undefined,
          productId: opts.productId || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },

  serials(opts: {
    q?: string
    productId?: string
    status?: string
    locationId?: string
  } = {}) {
    return apiClient
      .get<StockSerial[]>('/inventory/serials', {
        params: {
          q: opts.q || undefined,
          productId: opts.productId || undefined,
          status: opts.status || undefined,
          locationId: opts.locationId || undefined,
        },
      })
      .then((r) => r.data)
  },

  alerts(opts: {
    acknowledged?: boolean
    warehouseId?: string
    productId?: string
    alertType?: string
  } = {}) {
    return apiClient
      .get<StockAlert[]>('/inventory/alerts', {
        params: {
          acknowledged: opts.acknowledged,
          warehouseId: opts.warehouseId || undefined,
          productId: opts.productId || undefined,
          alertType: opts.alertType || undefined,
        },
      })
      .then((r) => r.data)
  },

  acknowledgeAlert(id: string) {
    return apiClient
      .post<StockAlert>(`/inventory/alerts/${id}/acknowledge`)
      .then((r) => r.data)
  },

  valuation(warehouseId?: string) {
    return apiClient
      .get<StockValuation>('/inventory/valuation', {
        params: { warehouseId: warehouseId || undefined },
      })
      .then((r) => r.data)
  },

  movements(opts: {
    warehouseId?: string
    productId?: string
    lotId?: string
    serialId?: string
    fromLocationId?: string
    toLocationId?: string
    documentType?: string
    documentId?: string
    employeeId?: string
    movementType?: string
    from?: string
    to?: string
    q?: string
  } = {}) {
    return apiClient
      .get<StockMovement[]>('/inventory/movements', {
        params: {
          warehouseId: opts.warehouseId || undefined,
          productId: opts.productId || undefined,
          lotId: opts.lotId || undefined,
          serialId: opts.serialId || undefined,
          fromLocationId: opts.fromLocationId || undefined,
          toLocationId: opts.toLocationId || undefined,
          documentType: opts.documentType || undefined,
          documentId: opts.documentId || undefined,
          employeeId: opts.employeeId || undefined,
          movementType: opts.movementType || undefined,
          from: opts.from || undefined,
          to: opts.to || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },

  traceProduct(productId: string) {
    return apiClient
      .get<StockMovement[]>(`/inventory/trace/product/${productId}`)
      .then((r) => r.data)
  },

  traceLot(lotId: string) {
    return apiClient
      .get<StockMovement[]>(`/inventory/trace/lot/${lotId}`)
      .then((r) => r.data)
  },

  traceSerial(serialId: string) {
    return apiClient
      .get<StockMovement[]>(`/inventory/trace/serial/${serialId}`)
      .then((r) => r.data)
  },

  receive(payload: {
    warehouseId: string
    locationId: string
    productId: string
    qty: number
    lotCode?: string
    manufacturedOn?: string
    expiresOn?: string
    serialCodes?: string[]
    reason?: string
    reference?: string
  }) {
    return apiClient.post<StockBalance>('/inventory/receive', payload).then((r) => r.data)
  },

  move(payload: {
    warehouseId: string
    fromLocationId: string
    toLocationId: string
    productId: string
    lotId?: string
    qty: number
    reason?: string
    reference?: string
  }) {
    return apiClient.post<StockBalance>('/inventory/move', payload).then((r) => r.data)
  },

  adjust(payload: {
    warehouseId: string
    locationId: string
    productId: string
    lotId?: string
    qtyDelta: number
    reason: string
    reference?: string
  }) {
    return apiClient.post<StockBalance>('/inventory/adjust', payload).then((r) => r.data)
  },

  reserve(payload: {
    warehouseId: string
    locationId: string
    productId: string
    lotId?: string
    qty: number
    reference?: string
    notes?: string
  }) {
    return apiClient
      .post<StockReservation>('/inventory/reserve', payload)
      .then((r) => r.data)
  },

  releaseReservation(id: string) {
    return apiClient
      .post<StockReservation>(`/inventory/reservations/${id}/release`)
      .then((r) => r.data)
  },

  allocate(payload: {
    warehouseId: string
    productId: string
    qty: number
    strategy?: 'FIFO' | 'FEFO'
  }) {
    return apiClient.post<StockAllocation>('/inventory/allocate', payload).then((r) => r.data)
  },
}
