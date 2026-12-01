import { apiClient } from '../../core/auth/apiClient'

export type WarehouseTaskType =
  | 'PUTAWAY'
  | 'PICK'
  | 'PACK'
  | 'REPLENISH'
  | 'RELOCATE'
  | 'COUNT'
  | 'TRANSFER_PREP'
  | 'TRANSFER_IN'
  | 'GENERAL'

export type WarehouseTaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export type WarehouseTaskStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'DONE'
  | 'CANCELLED'

export type WarehouseTaskAssignment = {
  id: string
  taskId: string
  employeeId: string
  assignedAt: string
  unassignedAt: string | null
  assignedByUserId: string | null
  reason: string
}

export type WarehouseTask = {
  id: string
  number: string
  warehouseId: string
  taskType: WarehouseTaskType
  priority: WarehouseTaskPriority
  status: WarehouseTaskStatus
  title: string
  description: string
  notes: string
  assigneeEmployeeId: string | null
  teamId: string | null
  dueAt: string | null
  scheduledAt: string | null
  startedAt: string | null
  completedAt: string | null
  completedByUserId: string | null
  cancelledAt: string | null
  cancelReason: string
  fromLocationId: string | null
  toLocationId: string | null
  zoneId: string | null
  documentType: string | null
  documentId: string | null
  reference: string | null
  productId: string | null
  qty: number | null
  documentLineId: string | null
  createdAt: string
  updatedAt: string
  assignments: WarehouseTaskAssignment[]
}

export type WorkloadDashboard = {
  warehouseId: string
  openCount: number
  assignedCount: number
  inProgressCount: number
  overdueCount: number
  dueSoonCount: number
  employeeLoads: { employeeId: string; openTaskCount: number }[]
}

export type ProductivityDashboard = {
  warehouseId: string
  from: string
  to: string
  completedToday: number
  completedInRange: number
  avgCompletionMinutes: number | null
  completionRate: number
  overdueCompletionRatio: number
  completedByType: { taskType: string; completedCount: number }[]
}

export const warehouseTasksApi = {
  list(opts: {
    q?: string
    warehouseId?: string
    status?: string
    priority?: string
    taskType?: string
    assigneeEmployeeId?: string
    overdueOnly?: boolean
  } = {}) {
    return apiClient
      .get<WarehouseTask[]>('/warehouse-tasks', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
          priority: opts.priority || undefined,
          taskType: opts.taskType || undefined,
          assigneeEmployeeId: opts.assigneeEmployeeId || undefined,
          overdueOnly: opts.overdueOnly || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<WarehouseTask>(`/warehouse-tasks/${id}`).then((r) => r.data)
  },
  create(payload: {
    warehouseId: string
    taskType: WarehouseTaskType
    priority?: WarehouseTaskPriority
    title: string
    description?: string
    notes?: string
    dueAt?: string
    fromLocationId?: string
    toLocationId?: string
    zoneId?: string
    documentType?: string
    documentId?: string
    reference?: string
  }) {
    return apiClient.post<WarehouseTask>('/warehouse-tasks', payload).then((r) => r.data)
  },
  update(
    id: string,
    payload: {
      priority?: WarehouseTaskPriority
      title?: string
      description?: string
      notes?: string
      dueAt?: string | null
      fromLocationId?: string
      toLocationId?: string
      zoneId?: string
      documentType?: string
      documentId?: string
      reference?: string
    },
  ) {
    return apiClient.put<WarehouseTask>(`/warehouse-tasks/${id}`, payload).then((r) => r.data)
  },
  assign(id: string, employeeId: string, reason?: string) {
    return apiClient
      .post<WarehouseTask>(`/warehouse-tasks/${id}/assign`, { employeeId, reason })
      .then((r) => r.data)
  },
  reassign(id: string, employeeId: string, reason?: string) {
    return apiClient
      .post<WarehouseTask>(`/warehouse-tasks/${id}/reassign`, { employeeId, reason })
      .then((r) => r.data)
  },
  start(id: string) {
    return apiClient.post<WarehouseTask>(`/warehouse-tasks/${id}/start`).then((r) => r.data)
  },
  complete(id: string) {
    return apiClient.post<WarehouseTask>(`/warehouse-tasks/${id}/complete`).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<WarehouseTask>(`/warehouse-tasks/${id}/cancel`, { reason })
      .then((r) => r.data)
  },
  workload(warehouseId: string) {
    return apiClient
      .get<WorkloadDashboard>('/warehouse-tasks/dashboard/workload', {
        params: { warehouseId },
      })
      .then((r) => r.data)
  },
  productivity(warehouseId: string, from?: string, to?: string) {
    return apiClient
      .get<ProductivityDashboard>('/warehouse-tasks/dashboard/productivity', {
        params: { warehouseId, from, to },
      })
      .then((r) => r.data)
  },
}
