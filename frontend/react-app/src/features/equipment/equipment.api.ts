import { apiClient } from '../../core/auth/apiClient'

export type EquipmentCategory =
  | 'FORKLIFT'
  | 'PALLET_TRUCK'
  | 'ELECTRIC_PALLET_TRUCK'
  | 'HAND_TRUCK'
  | 'BARCODE_SCANNER'
  | 'HANDHELD_TERMINAL'
  | 'WAREHOUSE_PRINTER'
  | 'LOADING_EQUIPMENT'
  | 'SAFETY_EQUIPMENT'
  | 'OTHER'

export type EquipmentStatus =
  | 'AVAILABLE'
  | 'IN_USE'
  | 'MAINTENANCE'
  | 'OUT_OF_SERVICE'
  | 'RETIRED'

export type EquipmentInspectionResult = 'PASS' | 'CONDITIONAL' | 'FAIL'

export type EquipmentScheduleType = 'PREVENTIVE' | 'INSPECTION' | 'SERVICE' | 'OTHER'

export type EquipmentOrderType = 'REQUEST' | 'REPAIR' | 'PREVENTIVE' | 'INSPECTION'

export type EquipmentOrderStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type EquipmentPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export type WarehouseEquipment = {
  id: string
  organisationId: string
  warehouseId: string
  code: string
  name: string
  serialNumber: string
  category: EquipmentCategory
  status: EquipmentStatus
  manufacturer: string
  model: string
  locationId: string | null
  locationLabel: string
  assigneeEmployeeId: string | null
  purchaseDate: string | null
  purchaseCost: number | null
  currency: string
  hourMeter: number
  lastInspectionAt: string | null
  nextInspectionAt: string | null
  plannedReplacementAt: string | null
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type EquipmentAssignment = {
  id: string
  equipmentId: string
  employeeId: string | null
  warehouseId: string | null
  assignedAt: string
  releasedAt: string | null
  notes: string
  createdAt: string
}

export type EquipmentInspection = {
  id: string
  equipmentId: string
  inspectedAt: string
  result: EquipmentInspectionResult
  inspectorName: string
  nextDueAt: string | null
  notes: string
  createdAt: string
}

export type EquipmentUsageLog = {
  id: string
  equipmentId: string
  employeeId: string | null
  startedAt: string
  endedAt: string | null
  hourMeterStart: number | null
  hourMeterEnd: number | null
  hoursUsed: number | null
  notes: string
  createdAt: string
}

export type EquipmentReminder = {
  equipmentId: string
  equipmentCode: string
  equipmentName: string
  reminderType: string
  dueDate: string | null
  dueHours: number | null
  overdue: boolean
  detail: string
}

export type EquipmentSchedule = {
  id: string
  organisationId: string
  equipmentId: string
  title: string
  scheduleType: EquipmentScheduleType
  intervalHours: number | null
  intervalDays: number | null
  lastDoneAt: string | null
  lastDoneHours: number | null
  nextDueAt: string | null
  nextDueHours: number | null
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type EquipmentOrder = {
  id: string
  organisationId: string
  number: string
  equipmentId: string
  scheduleId: string | null
  orderType: EquipmentOrderType
  status: EquipmentOrderStatus
  priority: EquipmentPriority
  title: string
  description: string
  immobilize: boolean
  wasImmobilized: boolean
  laborCost: number
  partsCost: number
  otherCost: number
  totalCost: number
  currency: string
  hourMeterAtService: number | null
  vendorName: string
  requestedAt: string
  startedAt: string | null
  completedAt: string | null
  notes: string
  createdAt: string
  updatedAt: string
  parts: EquipmentPart[]
}

export type EquipmentPart = {
  id: string
  orderId: string
  partCode: string
  partName: string
  quantity: number
  unitCost: number
  totalCost: number
  notes: string
  createdAt: string
}

export const equipmentApi = {
  list(params: {
    organisationId: string
    warehouseId?: string
    category?: EquipmentCategory
    status?: EquipmentStatus
    activeOnly?: boolean
    q?: string
  }) {
    return apiClient.get<WarehouseEquipment[]>('/equipment', { params }).then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<WarehouseEquipment>(`/equipment/${id}`).then((r) => r.data)
  },
  create(payload: Record<string, unknown>) {
    return apiClient.post<WarehouseEquipment>('/equipment', payload).then((r) => r.data)
  },
  update(id: string, payload: Record<string, unknown>) {
    return apiClient.put<WarehouseEquipment>(`/equipment/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/equipment/${id}`).then(() => undefined)
  },
  assign(id: string, payload: { employeeId?: string | null; notes?: string }) {
    return apiClient.post<WarehouseEquipment>(`/equipment/${id}/assign`, payload).then((r) => r.data)
  },
  release(id: string) {
    return apiClient.post<WarehouseEquipment>(`/equipment/${id}/release`).then((r) => r.data)
  },
  listAssignments(id: string) {
    return apiClient.get<EquipmentAssignment[]>(`/equipment/${id}/assignments`).then((r) => r.data)
  },
  createInspection(id: string, payload: Record<string, unknown>) {
    return apiClient
      .post<EquipmentInspection>(`/equipment/${id}/inspections`, payload)
      .then((r) => r.data)
  },
  listInspections(id: string) {
    return apiClient.get<EquipmentInspection[]>(`/equipment/${id}/inspections`).then((r) => r.data)
  },
  startUsage(id: string, payload?: { employeeId?: string | null }) {
    return apiClient
      .post<EquipmentUsageLog>(`/equipment/${id}/usage/start`, payload ?? {})
      .then((r) => r.data)
  },
  endUsage(id: string, payload: { usageLogId: string; hourMeterEnd?: number; notes?: string }) {
    return apiClient.post<EquipmentUsageLog>(`/equipment/${id}/usage/end`, payload).then((r) => r.data)
  },
  listUsage(id: string) {
    return apiClient.get<EquipmentUsageLog[]>(`/equipment/${id}/usage`).then((r) => r.data)
  },
  reminders(organisationId: string) {
    return apiClient
      .get<EquipmentReminder[]>('/equipment/reminders', { params: { organisationId } })
      .then((r) => r.data)
  },
}

export const equipmentMaintenanceApi = {
  listSchedules(params: {
    organisationId: string
    equipmentId?: string
    activeOnly?: boolean
  }) {
    return apiClient.get<EquipmentSchedule[]>('/equipment/schedules', { params }).then((r) => r.data)
  },
  createSchedule(payload: Record<string, unknown>) {
    return apiClient.post<EquipmentSchedule>('/equipment/schedules', payload).then((r) => r.data)
  },
  updateSchedule(id: string, payload: Record<string, unknown>) {
    return apiClient.put<EquipmentSchedule>(`/equipment/schedules/${id}`, payload).then((r) => r.data)
  },
  deleteSchedule(id: string) {
    return apiClient.delete(`/equipment/schedules/${id}`).then(() => undefined)
  },
  listOrders(params: {
    organisationId: string
    equipmentId?: string
    status?: EquipmentOrderStatus
  }) {
    return apiClient.get<EquipmentOrder[]>('/equipment/orders', { params }).then((r) => r.data)
  },
  getOrder(id: string) {
    return apiClient.get<EquipmentOrder>(`/equipment/orders/${id}`).then((r) => r.data)
  },
  createOrder(payload: Record<string, unknown>) {
    return apiClient.post<EquipmentOrder>('/equipment/orders', payload).then((r) => r.data)
  },
  advanceOrder(id: string, status: EquipmentOrderStatus) {
    return apiClient
      .put<EquipmentOrder>(`/equipment/orders/${id}/status`, { status })
      .then((r) => r.data)
  },
  addPart(orderId: string, payload: Record<string, unknown>) {
    return apiClient
      .post<EquipmentPart>(`/equipment/orders/${orderId}/parts`, payload)
      .then((r) => r.data)
  },
  removePart(orderId: string, partId: string) {
    return apiClient.delete(`/equipment/orders/${orderId}/parts/${partId}`).then(() => undefined)
  },
}