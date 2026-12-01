import { apiClient } from '../../core/auth/apiClient'
import type { AttendanceRecord, SpringPage, WorkShift } from '../../core/api/page.types'

export type AttendanceSearchParams = {
  page?: number
  size?: number
  q?: string
  dateFrom?: string
  dateTo?: string
  employeeId?: string
  warehouseId?: string
  departmentId?: string
  shiftId?: string
  attendanceStatus?: string
}

export type CreateAttendancePayload = {
  employeeId: string
  shiftId?: string | null
  attendanceDate: string
  checkInAt?: string | null
  checkOutAt?: string | null
  notes?: string
  reason: string
}

export type UpdateAttendancePayload = {
  shiftId?: string | null
  checkInAt?: string | null
  checkOutAt?: string | null
  notes?: string
  reason?: string
}

export type WorkShiftPayload = {
  warehouseId: string
  departmentId?: string | null
  positionId?: string | null
  code?: string
  name: string
  startTime: string
  endTime: string
  breakMinutes?: number
  graceLateMinutes?: number
  graceEarlyMinutes?: number
  crossesMidnight?: boolean
  active?: boolean
  notes?: string
}

function downloadBlob(data: Blob, filename: string) {
  const blobUrl = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = blobUrl
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(blobUrl)
}

export const attendanceApi = {
  myToday() {
    return apiClient
      .get<AttendanceRecord | null>('/attendance/me/today')
      .then((r) => (r.data && typeof r.data === 'object' ? r.data : null))
  },

  myHistory(opts: { page?: number; size?: number; dateFrom?: string; dateTo?: string } = {}) {
    return apiClient
      .get<SpringPage<AttendanceRecord>>('/attendance/me/history', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 30,
          dateFrom: opts.dateFrom || undefined,
          dateTo: opts.dateTo || undefined,
        },
      })
      .then((r) => r.data)
  },

  checkIn() {
    return apiClient.post<AttendanceRecord>('/attendance/me/check-in').then((r) => r.data)
  },

  checkOut() {
    return apiClient.post<AttendanceRecord>('/attendance/me/check-out').then((r) => r.data)
  },

  list(opts: AttendanceSearchParams = {}) {
    return apiClient
      .get<SpringPage<AttendanceRecord>>('/attendance', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 50,
          q: opts.q || undefined,
          dateFrom: opts.dateFrom || undefined,
          dateTo: opts.dateTo || undefined,
          employeeId: opts.employeeId || undefined,
          warehouseId: opts.warehouseId || undefined,
          departmentId: opts.departmentId || undefined,
          shiftId: opts.shiftId || undefined,
          attendanceStatus: opts.attendanceStatus || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<AttendanceRecord>(`/attendance/${id}`).then((r) => r.data)
  },

  create(payload: CreateAttendancePayload) {
    return apiClient.post<AttendanceRecord>('/attendance', payload).then((r) => r.data)
  },

  update(id: string, payload: UpdateAttendancePayload) {
    return apiClient.put<AttendanceRecord>(`/attendance/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/attendance/${id}`).then(() => undefined)
  },

  async export(opts: AttendanceSearchParams = {}) {
    const response = await apiClient.get('/attendance/export', {
      params: {
        q: opts.q || undefined,
        dateFrom: opts.dateFrom || undefined,
        dateTo: opts.dateTo || undefined,
        employeeId: opts.employeeId || undefined,
        warehouseId: opts.warehouseId || undefined,
        departmentId: opts.departmentId || undefined,
        shiftId: opts.shiftId || undefined,
        attendanceStatus: opts.attendanceStatus || undefined,
      },
      responseType: 'blob',
    })
    downloadBlob(response.data, 'attendance-export.csv')
  },
}

export const workShiftsApi = {
  list(
    opts: {
      q?: string
      active?: boolean
      warehouseId?: string
      departmentId?: string
      positionId?: string
      page?: number
      size?: number
    } = {},
  ) {
    return apiClient
      .get<SpringPage<WorkShift>>('/work-shifts', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 50,
          q: opts.q || undefined,
          active: opts.active,
          warehouseId: opts.warehouseId || undefined,
          departmentId: opts.departmentId || undefined,
          positionId: opts.positionId || undefined,
        },
      })
      .then((r) => r.data)
  },

  listActive(opts: { warehouseId?: string; departmentId?: string; positionId?: string } = {}) {
    return apiClient
      .get<WorkShift[]>('/work-shifts/active', {
        params: {
          warehouseId: opts.warehouseId || undefined,
          departmentId: opts.departmentId || undefined,
          positionId: opts.positionId || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<WorkShift>(`/work-shifts/${id}`).then((r) => r.data)
  },

  create(payload: WorkShiftPayload) {
    return apiClient.post<WorkShift>('/work-shifts', payload).then((r) => r.data)
  },

  update(id: string, payload: WorkShiftPayload) {
    return apiClient.put<WorkShift>(`/work-shifts/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/work-shifts/${id}`).then(() => undefined)
  },
}
