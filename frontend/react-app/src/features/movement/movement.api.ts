import { apiClient } from '../../core/auth/apiClient'

export type WarehouseMovementType =
  | 'RELOCATE'
  | 'PUTAWAY'
  | 'REPLENISH'
  | 'PICK'
  | 'PACK'
  | 'TRANSFER'

export type WarehouseMovementStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'APPROVED'
  | 'POSTED'
  | 'CANCELLED'

export type WarehouseMovementLine = {
  id: string
  movementId: string
  lineNo: number
  productId: string
  lotId: string | null
  fromLocationId: string
  toLocationId: string
  qty: number
  serialCodes: string
  notes: string
}

export type WarehouseMovement = {
  id: string
  number: string
  movementType: WarehouseMovementType
  fromWarehouseId: string
  toWarehouseId: string
  status: WarehouseMovementStatus
  reason: string
  reference: string | null
  notes: string
  cancelReason: string
  createdAt: string
  updatedAt: string
  lines: WarehouseMovementLine[]
}

export type LedgerMovement = {
  id: string
  movementType: string
  warehouseId: string
  productId: string
  qty: number
  reason: string
  reference: string | null
  documentType: string | null
  createdAt: string
}

export const warehouseMovementsApi = {
  list(opts: {
    q?: string
    warehouseId?: string
    status?: string
    movementType?: string
  } = {}) {
    return apiClient
      .get<WarehouseMovement[]>('/warehouse-movements', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
          movementType: opts.movementType || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<WarehouseMovement>(`/warehouse-movements/${id}`).then((r) => r.data)
  },
  create(payload: {
    movementType: WarehouseMovementType
    fromWarehouseId: string
    toWarehouseId?: string
    reason: string
    reference?: string
    notes?: string
  }) {
    return apiClient.post<WarehouseMovement>('/warehouse-movements', payload).then((r) => r.data)
  },
  update(id: string, payload: { reason?: string; reference?: string; notes?: string }) {
    return apiClient.put<WarehouseMovement>(`/warehouse-movements/${id}`, payload).then((r) => r.data)
  },
  upsertLine(
    id: string,
    payload: {
      lineId?: string
      productId: string
      lotId?: string
      fromLocationId: string
      toLocationId: string
      qty: number
      serialCodes?: string
      notes?: string
    },
  ) {
    return apiClient
      .post<WarehouseMovement>(`/warehouse-movements/${id}/lines`, payload)
      .then((r) => r.data)
  },
  deleteLine(id: string, lineId: string) {
    return apiClient.delete(`/warehouse-movements/${id}/lines/${lineId}`).then(() => undefined)
  },
  validate(id: string) {
    return apiClient.post<WarehouseMovement>(`/warehouse-movements/${id}/validate`).then((r) => r.data)
  },
  approve(id: string) {
    return apiClient.post<WarehouseMovement>(`/warehouse-movements/${id}/approve`).then((r) => r.data)
  },
  post(id: string) {
    return apiClient.post<WarehouseMovement>(`/warehouse-movements/${id}/post`).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<WarehouseMovement>(`/warehouse-movements/${id}/cancel`, { reason: reason || '' })
      .then((r) => r.data)
  },
  ledger(id: string) {
    return apiClient
      .get<LedgerMovement[]>(`/warehouse-movements/${id}/movements`)
      .then((r) => r.data)
  },
}
