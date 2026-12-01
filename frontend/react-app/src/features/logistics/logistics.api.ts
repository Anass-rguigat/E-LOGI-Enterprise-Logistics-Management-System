import { apiClient } from '../../core/auth/apiClient'

export type LogisticsRequestType =
  | 'INTERNAL_MOVE'
  | 'WAREHOUSE_TRANSFER'
  | 'DEPT_TO_WAREHOUSE'
  | 'WAREHOUSE_TO_WAREHOUSE'

export type LogisticsRequestStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'AWAITING_VALIDATION'
  | 'COMPLETED'
  | 'CANCELLED'

export type LogisticsPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export type LogisticsTeamMember = {
  id: string
  teamId: string
  employeeId: string
  createdAt: string
}

export type LogisticsTeam = {
  id: string
  organisationId: string
  warehouseId: string | null
  code: string
  name: string
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
  members: LogisticsTeamMember[]
}

export type LogisticsRequestLine = {
  id: string
  requestId: string
  lineNo: number
  productId: string
  qty: number
  lotHint: string | null
  serialHint: string | null
  fromLocationId: string | null
  toLocationId: string | null
  notes: string
  spawnedTaskId: string | null
  stockPostedAt: string | null
}

export type LogisticsLinkedTask = {
  id: string
  number: string
  taskType: string
  priority: LogisticsPriority
  status: string
  title: string
  assigneeEmployeeId: string | null
  teamId: string | null
  dueAt: string | null
  scheduledAt: string | null
  productId: string | null
  qty: number | null
  documentLineId: string | null
}

export type LogisticsHistoryEvent = {
  eventId: string
  requestId: string
  requestNumber: string
  requestTitle: string
  requestStatus: LogisticsRequestStatus
  warehouseId: string
  eventType: string
  message: string
  actorUserId: string | null
  createdAt: string
}

export type LogisticsTimelineEvent = {
  id: string
  eventType: string
  message: string
  actorUserId: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

export type LogisticsIncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type LogisticsIncidentStatus = 'OPEN' | 'ESCALATED' | 'RESOLVED'

export type LogisticsIncident = {
  id: string
  requestId: string
  requestNumber: string | null
  number: string
  severity: LogisticsIncidentSeverity
  status: LogisticsIncidentStatus
  title: string
  description: string
  reportedByUserId: string | null
  assigneeEmployeeId: string | null
  escalatedAt: string | null
  escalatedByUserId: string | null
  escalateReason: string
  resolvedAt: string | null
  resolvedByUserId: string | null
  resolutionNotes: string
  createdAt: string
}

export type LogisticsRequest = {
  id: string
  number: string
  requestType: LogisticsRequestType
  priority: LogisticsPriority
  status: LogisticsRequestStatus
  title: string
  notes: string
  reference: string | null
  warehouseId: string
  fromWarehouseId: string | null
  toWarehouseId: string | null
  departmentId: string | null
  fromLocationId: string | null
  toLocationId: string | null
  teamId: string | null
  assigneeEmployeeId: string | null
  scheduledAt: string | null
  dueAt: string | null
  tasksSpawnedAt: string | null
  delayNotifiedAt: string | null
  validatedAt: string | null
  approvedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  cancelReason: string
  createdAt: string
  updatedAt: string
  tasksTotal: number
  tasksDone: number
  tasksCancelled: number
  progressPercent: number
  lines: LogisticsRequestLine[]
  tasks: LogisticsLinkedTask[]
  incidents: LogisticsIncident[]
}

export type LogisticsDashboard = {
  warehouseId: string | null
  draftCount: number
  validatedCount: number
  approvedCount: number
  inProgressCount: number
  awaitingValidationCount: number
  completedCount: number
  cancelledCount: number
  delayedCount: number
  openIncidentCount: number
  teamLoads: {
    teamId: string
    openCount: number
    estimatedHours: number
    capacityHours: number
    utilizationPercent: number
  }[]
  employeeLoads: {
    employeeId: string
    openCount: number
    estimatedHours: number
    capacityHours: number
    utilizationPercent: number
  }[]
}

export const logisticsTeamsApi = {
  list(opts: {
    organisationId?: string
    warehouseId?: string
    activeOnly?: boolean
    q?: string
  } = {}) {
    return apiClient
      .get<LogisticsTeam[]>('/logistics/teams', {
        params: {
          organisationId: opts.organisationId || undefined,
          warehouseId: opts.warehouseId || undefined,
          activeOnly: opts.activeOnly || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<LogisticsTeam>(`/logistics/teams/${id}`).then((r) => r.data)
  },
  create(payload: {
    organisationId: string
    warehouseId?: string
    code?: string
    name: string
    active?: boolean
    notes?: string
  }) {
    return apiClient.post<LogisticsTeam>('/logistics/teams', payload).then((r) => r.data)
  },
  update(
    id: string,
    payload: {
      warehouseId?: string
      code?: string
      name?: string
      active?: boolean
      notes?: string
    },
  ) {
    return apiClient.put<LogisticsTeam>(`/logistics/teams/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/logistics/teams/${id}`).then(() => undefined)
  },
  addMember(id: string, employeeId: string) {
    return apiClient
      .post<LogisticsTeamMember>(`/logistics/teams/${id}/members`, { employeeId })
      .then((r) => r.data)
  },
  removeMember(id: string, employeeId: string) {
    return apiClient.delete(`/logistics/teams/${id}/members/${employeeId}`).then(() => undefined)
  },
}

export const logisticsRequestsApi = {
  list(opts: {
    q?: string
    warehouseId?: string
    status?: string
    requestType?: string
    priority?: string
    teamId?: string
  } = {}) {
    return apiClient
      .get<LogisticsRequest[]>('/logistics/requests', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
          requestType: opts.requestType || undefined,
          priority: opts.priority || undefined,
          teamId: opts.teamId || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<LogisticsRequest>(`/logistics/requests/${id}`).then((r) => r.data)
  },
  create(payload: {
    requestType: LogisticsRequestType
    priority?: LogisticsPriority
    title: string
    notes?: string
    warehouseId: string
    fromWarehouseId?: string
    toWarehouseId?: string
    departmentId?: string
    fromLocationId?: string
    toLocationId?: string
    scheduledAt?: string
    dueAt?: string
  }) {
    return apiClient.post<LogisticsRequest>('/logistics/requests', payload).then((r) => r.data)
  },
  update(
    id: string,
    payload: {
      priority?: LogisticsPriority
      title?: string
      notes?: string
      fromWarehouseId?: string
      toWarehouseId?: string
      departmentId?: string
      fromLocationId?: string | null
      toLocationId?: string | null
      scheduledAt?: string | null
      dueAt?: string | null
    },
  ) {
    return apiClient.put<LogisticsRequest>(`/logistics/requests/${id}`, payload).then((r) => r.data)
  },
  addLine(
    id: string,
    payload: {
      productId: string
      qty: number
      lotHint?: string
      serialHint?: string
      fromLocationId?: string
      toLocationId?: string
      notes?: string
    },
  ) {
    return apiClient
      .post<LogisticsRequestLine>(`/logistics/requests/${id}/lines`, payload)
      .then((r) => r.data)
  },
  removeLine(id: string, lineId: string) {
    return apiClient.delete(`/logistics/requests/${id}/lines/${lineId}`).then(() => undefined)
  },
  validate(id: string) {
    return apiClient.post<LogisticsRequest>(`/logistics/requests/${id}/validate`).then((r) => r.data)
  },
  approve(id: string) {
    return apiClient.post<LogisticsRequest>(`/logistics/requests/${id}/approve`).then((r) => r.data)
  },
  assign(id: string, payload: { employeeId?: string; teamId?: string }) {
    return apiClient
      .post<LogisticsRequest>(`/logistics/requests/${id}/assign`, payload)
      .then((r) => r.data)
  },
  complete(id: string) {
    return apiClient.post<LogisticsRequest>(`/logistics/requests/${id}/complete`).then((r) => r.data)
  },
  confirmExecution(id: string) {
    return apiClient
      .post<LogisticsRequest>(`/logistics/requests/${id}/confirm-execution`)
      .then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<LogisticsRequest>(`/logistics/requests/${id}/cancel`, { reason })
      .then((r) => r.data)
  },
  reschedule(id: string, payload: { scheduledAt: string; dueAt: string }) {
    return apiClient
      .post<LogisticsRequest>(`/logistics/requests/${id}/reschedule`, payload)
      .then((r) => r.data)
  },
  reportIncident(
    id: string,
    payload: {
      severity?: LogisticsIncidentSeverity
      title: string
      description?: string
      assigneeEmployeeId?: string
    },
  ) {
    return apiClient
      .post<LogisticsIncident>(`/logistics/requests/${id}/incidents`, payload)
      .then((r) => r.data)
  },
  resolveIncident(id: string, incidentId: string, resolutionNotes?: string) {
    return apiClient
      .post<LogisticsIncident>(`/logistics/requests/${id}/incidents/${incidentId}/resolve`, {
        resolutionNotes,
      })
      .then((r) => r.data)
  },
  listIncidents(opts: {
    q?: string
    warehouseId?: string
    status?: LogisticsIncidentStatus
    severity?: LogisticsIncidentSeverity
  } = {}) {
    return apiClient
      .get<LogisticsIncident[]>('/logistics/incidents', {
        params: {
          q: opts.q || undefined,
          warehouseId: opts.warehouseId || undefined,
          status: opts.status || undefined,
          severity: opts.severity || undefined,
        },
      })
      .then((r) => r.data)
  },
  assignIncident(incidentId: string, employeeId: string) {
    return apiClient
      .post<LogisticsIncident>(`/logistics/incidents/${incidentId}/assign`, { employeeId })
      .then((r) => r.data)
  },
  escalateIncident(incidentId: string, reason?: string) {
    return apiClient
      .post<LogisticsIncident>(`/logistics/incidents/${incidentId}/escalate`, { reason })
      .then((r) => r.data)
  },
  resolveIncidentGlobal(incidentId: string, resolutionNotes?: string) {
    return apiClient
      .post<LogisticsIncident>(`/logistics/incidents/${incidentId}/resolve`, { resolutionNotes })
      .then((r) => r.data)
  },
  delayed(warehouseId?: string) {
    return apiClient
      .get<LogisticsRequest[]>('/logistics/alerts/delayed', {
        params: { warehouseId: warehouseId || undefined },
      })
      .then((r) => r.data)
  },
  dashboard(warehouseId?: string) {
    return apiClient
      .get<LogisticsDashboard>('/logistics/dashboard', {
        params: { warehouseId: warehouseId || undefined },
      })
      .then((r) => r.data)
  },
  plan(opts: { warehouseId?: string; from: string; to: string }) {
    return apiClient
      .get<LogisticsRequest[]>('/logistics/plan', {
        params: {
          warehouseId: opts.warehouseId || undefined,
          from: opts.from,
          to: opts.to,
        },
      })
      .then((r) => r.data)
  },
  timeline(id: string) {
    return apiClient
      .get<LogisticsTimelineEvent[]>(`/logistics/requests/${id}/timeline`)
      .then((r) => r.data)
  },
  history(opts: {
    warehouseId?: string
    from?: string
    to?: string
    eventType?: string
    q?: string
    limit?: number
  } = {}) {
    return apiClient
      .get<LogisticsHistoryEvent[]>('/logistics/history', {
        params: {
          warehouseId: opts.warehouseId || undefined,
          from: opts.from || undefined,
          to: opts.to || undefined,
          eventType: opts.eventType || undefined,
          q: opts.q || undefined,
          limit: opts.limit || undefined,
        },
      })
      .then((r) => r.data)
  },
  historyExport(opts: {
    warehouseId?: string
    from?: string
    to?: string
    eventType?: string
    q?: string
  } = {}) {
    return apiClient
      .get<Blob>('/logistics/history/export', {
        params: {
          warehouseId: opts.warehouseId || undefined,
          from: opts.from || undefined,
          to: opts.to || undefined,
          eventType: opts.eventType || undefined,
          q: opts.q || undefined,
        },
        responseType: 'blob',
      })
      .then((r) => r.data)
  },
}
