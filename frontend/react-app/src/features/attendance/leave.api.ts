import { apiClient } from '../../core/auth/apiClient'
import type { LeaveRequest, SpringPage } from '../../core/api/page.types'

export type LeaveListParams = {
  q?: string
  status?: string
  employeeId?: string
  leaveType?: string
  dateFrom?: string
  dateTo?: string
  ownOnly?: boolean
  page?: number
  size?: number
}

export const leavesApi = {
  list(opts: LeaveListParams = {}) {
    return apiClient
      .get<SpringPage<LeaveRequest>>('/leaves', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
          employeeId: opts.employeeId || undefined,
          leaveType: opts.leaveType || undefined,
          dateFrom: opts.dateFrom || undefined,
          dateTo: opts.dateTo || undefined,
          ownOnly: opts.ownOnly || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<LeaveRequest>(`/leaves/${id}`).then((r) => r.data)
  },

  create(payload: {
    employeeId?: string
    leaveType: string
    startDate: string
    endDate: string
    reason: string
    file?: File | null
  }) {
    const form = new FormData()
    if (payload.employeeId) form.append('employeeId', payload.employeeId)
    form.append('leaveType', payload.leaveType)
    form.append('startDate', payload.startDate)
    form.append('endDate', payload.endDate)
    form.append('reason', payload.reason)
    if (payload.file) form.append('file', payload.file)
    return apiClient
      .post<LeaveRequest>('/leaves', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  approve(id: string, reviewerComment?: string) {
    return apiClient
      .post<LeaveRequest>(`/leaves/${id}/approve`, { reviewerComment: reviewerComment || null })
      .then((r) => r.data)
  },

  reject(id: string, reviewerComment: string) {
    return apiClient
      .post<LeaveRequest>(`/leaves/${id}/reject`, { reviewerComment })
      .then((r) => r.data)
  },

  cancel(id: string) {
    return apiClient.post<LeaveRequest>(`/leaves/${id}/cancel`).then((r) => r.data)
  },

  async download(fileUrl: string, filename: string) {
    const path = fileUrl.startsWith('/api/v1') ? fileUrl.slice('/api/v1'.length) : fileUrl
    const response = await apiClient.get(path, { responseType: 'blob' })
    const blobUrl = URL.createObjectURL(response.data)
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = filename
    anchor.click()
    URL.revokeObjectURL(blobUrl)
  },
}
