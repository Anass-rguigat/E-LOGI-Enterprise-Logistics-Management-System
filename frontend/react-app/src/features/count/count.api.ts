import { apiClient } from '../../core/auth/apiClient'

export type InventoryCountScope = 'FULL' | 'PARTIAL' | 'CYCLE'
export type InventoryCountMode = 'BY_LOCATION' | 'BY_PRODUCT' | 'MIXED'
export type InventoryCountStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'APPROVED'
  | 'POSTED'
  | 'CANCELLED'
export type CountDiscrepancyType = 'MATCH' | 'OVER' | 'SHORT'
export type CountAssignmentRole = 'COUNTER' | 'REVIEWER'
export type CountAssignmentStatus = 'OPEN' | 'DONE' | 'CANCELLED'

export type InventoryCountLine = {
  id: string
  countId: string
  lineNo: number
  productId: string
  locationId: string
  lotId: string | null
  systemQty: number | null
  countedQty: number | null
  varianceQty: number | null
  discrepancyType: CountDiscrepancyType | null
  serialCodes: string
  assignedEmployeeId: string | null
  countedAt: string | null
  countedByEmployeeId: string | null
  notes: string
}

export type InventoryCountAssignment = {
  id: string
  countId: string
  employeeId: string
  role: CountAssignmentRole
  locationId: string | null
  zoneId: string | null
  status: CountAssignmentStatus
  assignedAt: string
  completedAt: string | null
}

export type InventoryCount = {
  id: string
  number: string
  warehouseId: string
  countScope: InventoryCountScope
  countMode: InventoryCountMode
  blindCount: boolean
  status: InventoryCountStatus
  scopeZoneId: string | null
  frozenAt: string | null
  notes: string
  validatedAt: string | null
  approvedAt: string | null
  postedAt: string | null
  cancelledAt: string | null
  cancelReason: string
  createdAt: string
  updatedAt: string
  lines: InventoryCountLine[]
  assignments: InventoryCountAssignment[]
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

export const inventoryCountsApi = {
  list(opts: {
    q?: string
    warehouseId?: string
    status?: string
    countScope?: string
  } = {}) {
    return apiClient
      .get<InventoryCount[]>('/inventory-counts', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
          countScope: opts.countScope || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<InventoryCount>(`/inventory-counts/${id}`).then((r) => r.data)
  },
  create(payload: {
    warehouseId: string
    countScope: InventoryCountScope
    countMode: InventoryCountMode
    blindCount?: boolean
    scopeZoneId?: string
    notes?: string
  }) {
    return apiClient.post<InventoryCount>('/inventory-counts', payload).then((r) => r.data)
  },
  generateLines(
    id: string,
    payload: { productIds?: string[]; locationIds?: string[] } = {},
  ) {
    return apiClient
      .post<InventoryCount>(`/inventory-counts/${id}/generate-lines`, payload)
      .then((r) => r.data)
  },
  updateCountedQty(
    id: string,
    lineId: string,
    payload: {
      countedQty: number
      serialCodes?: string
      notes?: string
      countedByEmployeeId?: string
    },
  ) {
    return apiClient
      .put<InventoryCountLine>(`/inventory-counts/${id}/lines/${lineId}`, payload)
      .then((r) => r.data)
  },
  assign(
    id: string,
    payload: {
      employeeId: string
      role?: CountAssignmentRole
      locationId?: string
      zoneId?: string
    },
  ) {
    return apiClient
      .post<InventoryCountAssignment>(`/inventory-counts/${id}/assignments`, payload)
      .then((r) => r.data)
  },
  removeAssignment(id: string, assignmentId: string) {
    return apiClient.delete(`/inventory-counts/${id}/assignments/${assignmentId}`)
  },
  validate(id: string) {
    return apiClient.post<InventoryCount>(`/inventory-counts/${id}/validate`).then((r) => r.data)
  },
  approve(id: string) {
    return apiClient.post<InventoryCount>(`/inventory-counts/${id}/approve`).then((r) => r.data)
  },
  post(id: string) {
    return apiClient.post<InventoryCount>(`/inventory-counts/${id}/post`).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<InventoryCount>(`/inventory-counts/${id}/cancel`, { reason })
      .then((r) => r.data)
  },
  ledger(id: string) {
    return apiClient
      .get<LedgerMovement[]>(`/inventory-counts/${id}/movements`)
      .then((r) => r.data)
  },
}
