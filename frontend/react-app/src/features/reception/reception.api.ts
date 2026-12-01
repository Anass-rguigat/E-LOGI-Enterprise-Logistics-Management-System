import { apiClient } from '../../core/auth/apiClient'
import type { Product } from '../../core/api/page.types'

export type ReceptionSourceType = 'EXTERNAL' | 'INTER_WAREHOUSE'
export type ExpectedArrivalStatus = 'PLANNED' | 'IN_PROGRESS' | 'CLOSED' | 'CANCELLED'
export type ReceptionStatus = 'DRAFT' | 'VALIDATED' | 'APPROVED' | 'POSTED' | 'CANCELLED'

export type ExpectedArrivalLine = {
  id: string
  expectedArrivalId: string
  productId: string
  qtyExpected: number
  qtyReceived: number
  lotHint: string | null
  notes: string
}

export type ExpectedArrival = {
  id: string
  number: string
  warehouseId: string
  sourceType: ReceptionSourceType
  fromWarehouseId: string | null
  expectedAt: string | null
  carrierRef: string | null
  externalRef: string | null
  dockHint: string | null
  zoneId: string | null
  status: ExpectedArrivalStatus
  notes: string
  createdAt: string
  updatedAt: string
  lines: ExpectedArrivalLine[]
}

export type ReceptionLine = {
  id: string
  receptionId: string
  lineNo: number
  productId: string
  locationId: string
  damagedLocationId: string | null
  expectedArrivalLineId: string | null
  qtyExpected: number | null
  qtyReceived: number
  qtyRejected: number
  qtyDamaged: number
  rejectReason: string
  lotCode: string | null
  manufacturedOn: string | null
  expiresOn: string | null
  serialCodes: string
  discrepancyType: string | null
  notes: string
  postedLotId: string | null
  postedDamagedLotId: string | null
}

export type ReceptionDocument = {
  id: string
  receptionId: string
  label: string
  fileId: string | null
  externalUrl: string | null
  notes: string
  createdAt: string
}

export type ReceptionDiscrepancy = {
  id: string
  receptionId: string
  receptionLineId: string | null
  discrepancyType: string
  message: string
  resolutionNotes: string
  createdAt: string
}

export type Reception = {
  id: string
  number: string
  warehouseId: string
  sourceType: ReceptionSourceType
  expectedArrivalId: string | null
  fromWarehouseId: string | null
  externalRef: string | null
  carrierRef: string | null
  status: ReceptionStatus
  notes: string
  cancelReason: string
  createdAt: string
  updatedAt: string
  lines: ReceptionLine[]
  documents: ReceptionDocument[]
  discrepancies: ReceptionDiscrepancy[]
}

export type StockMovement = {
  id: string
  movementType: string
  warehouseId: string
  productId: string
  lotId: string | null
  fromLocationId: string | null
  toLocationId: string | null
  qty: number
  reason: string
  reference: string | null
  documentType: string | null
  documentId: string | null
  createdAt: string
}

export const expectedArrivalsApi = {
  list(opts: { q?: string; warehouseId?: string; status?: string } = {}) {
    return apiClient
      .get<ExpectedArrival[]>('/expected-arrivals', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<ExpectedArrival>(`/expected-arrivals/${id}`).then((r) => r.data)
  },
  create(payload: {
    warehouseId: string
    sourceType: ReceptionSourceType
    fromWarehouseId?: string
    expectedAt?: string
    carrierRef?: string
    externalRef?: string
    dockHint?: string
    notes?: string
    lines?: { productId: string; qtyExpected: number; lotHint?: string; notes?: string }[]
  }) {
    return apiClient.post<ExpectedArrival>('/expected-arrivals', payload).then((r) => r.data)
  },
  cancel(id: string) {
    return apiClient.post<ExpectedArrival>(`/expected-arrivals/${id}/cancel`).then((r) => r.data)
  },
}

export const receptionsApi = {
  list(opts: { q?: string; warehouseId?: string; status?: string } = {}) {
    return apiClient
      .get<Reception[]>('/receptions', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<Reception>(`/receptions/${id}`).then((r) => r.data)
  },
  create(payload: {
    warehouseId: string
    sourceType?: ReceptionSourceType
    fromWarehouseId?: string
    expectedArrivalId?: string
    defaultLocationId?: string
    externalRef?: string
    carrierRef?: string
    notes?: string
  }) {
    return apiClient.post<Reception>('/receptions', payload).then((r) => r.data)
  },
  update(id: string, payload: { externalRef?: string; carrierRef?: string; notes?: string }) {
    return apiClient.put<Reception>(`/receptions/${id}`, payload).then((r) => r.data)
  },
  upsertLine(
    id: string,
    payload: {
      lineId?: string
      productId: string
      locationId: string
      damagedLocationId?: string
      qtyExpected?: number | null
      qtyReceived?: number
      qtyRejected?: number
      qtyDamaged?: number
      rejectReason?: string
      lotCode?: string
      manufacturedOn?: string
      expiresOn?: string
      serialCodes?: string
      notes?: string
    },
  ) {
    return apiClient.post<Reception>(`/receptions/${id}/lines`, payload).then((r) => r.data)
  },
  deleteLine(id: string, lineId: string) {
    return apiClient.delete(`/receptions/${id}/lines/${lineId}`).then(() => undefined)
  },
  addDocument(
    id: string,
    payload: { label?: string; fileId?: string; externalUrl?: string; notes?: string },
  ) {
    return apiClient.post<Reception>(`/receptions/${id}/documents`, payload).then((r) => r.data)
  },
  validate(id: string) {
    return apiClient.post<Reception>(`/receptions/${id}/validate`).then((r) => r.data)
  },
  approve(id: string) {
    return apiClient.post<Reception>(`/receptions/${id}/approve`).then((r) => r.data)
  },
  post(id: string) {
    return apiClient.post<Reception>(`/receptions/${id}/post`).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<Reception>(`/receptions/${id}/cancel`, { reason: reason || '' })
      .then((r) => r.data)
  },
  movements(id: string) {
    return apiClient.get<StockMovement[]>(`/receptions/${id}/movements`).then((r) => r.data)
  },
}

export const productScanApi = {
  byBarcode(code: string) {
    return apiClient
      .get<Product>(`/products/by-barcode/${encodeURIComponent(code)}`)
      .then((r) => r.data)
  },
}
