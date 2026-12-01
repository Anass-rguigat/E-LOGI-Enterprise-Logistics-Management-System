import { apiClient } from '../../core/auth/apiClient'
import type { AdminUser, Employee, SpringPage } from '../../core/api/page.types'

export type EmployeePayload = {
  firstName: string
  lastName: string
  maidenName?: string
  email: string
  personalEmail?: string
  phone?: string
  mobile?: string
  dateOfBirth?: string | null
  gender?: string
  nationalId?: string
  nationality?: string
  addressLine1?: string
  addressLine2?: string
  city?: string
  region?: string
  postalCode?: string
  countryCode?: string
  contractType?: string
  employmentStatus?: string
  warehouseId: string
  departmentId: string
  positionId: string
  managerEmployeeId?: string | null
  shiftPattern?: string
  notes?: string
}

export const employeesApi = {
  list(opts: {
    q?: string
    status?: string
    warehouseId?: string
    departmentId?: string
    page?: number
    size?: number
  } = {}) {
    return apiClient
      .get<SpringPage<Employee>>('/employees', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
          warehouseId: opts.warehouseId || undefined,
          departmentId: opts.departmentId || undefined,
        },
      })
      .then((r) => r.data)
  },

  unlinked(opts: { q?: string; page?: number; size?: number } = {}) {
    return apiClient
      .get<SpringPage<Employee>>('/employees/unlinked', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 50,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<Employee>(`/employees/${id}`).then((r) => r.data)
  },

  create(payload: EmployeePayload) {
    return apiClient.post<Employee>('/employees', payload).then((r) => r.data)
  },

  update(id: string, payload: EmployeePayload) {
    return apiClient.put<Employee>(`/employees/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/employees/${id}`).then(() => undefined)
  },

  uploadPhoto(id: string, file: File) {
    const body = new FormData()
    body.append('file', file)
    return apiClient
      .post<Employee>(`/employees/${id}/photo`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  clearPhoto(id: string) {
    return apiClient.delete(`/employees/${id}/photo`).then(() => undefined)
  },

  provisionUser(id: string, roleCodes?: string[]) {
    return apiClient
      .post<AdminUser>(`/employees/${id}/provision-user`, { roleCodes: roleCodes ?? [] })
      .then((r) => r.data)
  },
}
