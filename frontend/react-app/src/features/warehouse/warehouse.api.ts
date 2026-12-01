import { apiClient } from '../../core/auth/apiClient'
import type {
  Department,
  JobPosition,
  Organisation,
  SpringPage,
  StoredFile,
  Warehouse,
} from '../../core/api/page.types'

export const organisationApi = {
  get() {
    return apiClient.get<Organisation>('/organisation').then((r) => r.data)
  },
  update(payload: Partial<Organisation>) {
    return apiClient.put<Organisation>('/organisation', payload).then((r) => r.data)
  },
  uploadLogo(file: File) {
    const body = new FormData()
    body.append('file', file)
    return apiClient
      .post<Organisation>('/organisation/logo', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },
  clearLogo() {
    return apiClient.delete('/organisation/logo').then(() => undefined)
  },
}

export const filesApi = {
  upload(file: File) {
    const body = new FormData()
    body.append('file', file)
    return apiClient
      .post<StoredFile>('/files', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/files/${id}`).then(() => undefined)
  },
}

export const warehousesApi = {
  list(opts: { q?: string; status?: string; page?: number; size?: number } = {}) {
    return apiClient
      .get<SpringPage<Warehouse>>('/warehouses', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<Warehouse>(`/warehouses/${id}`).then((r) => r.data)
  },
  create(payload: Partial<Warehouse> & { code: string; name: string }) {
    return apiClient.post<Warehouse>('/warehouses', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<Warehouse> & { code: string; name: string }) {
    return apiClient.put<Warehouse>(`/warehouses/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/warehouses/${id}`).then(() => undefined)
  },
}

export const departmentsApi = {
  listAll(opts: {
    q?: string
    status?: string
    warehouseId?: string
    page?: number
    size?: number
  } = {}) {
    return apiClient
      .get<SpringPage<Department>>('/departments', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
          warehouseId: opts.warehouseId || undefined,
        },
      })
      .then((r) => r.data)
  },
  list(
    warehouseId: string,
    opts: { q?: string; status?: string; page?: number; size?: number } = {},
  ) {
    return apiClient
      .get<SpringPage<Department>>(`/warehouses/${warehouseId}/departments`, {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<Department>(`/departments/${id}`).then((r) => r.data)
  },
  create(warehouseId: string, payload: Partial<Department> & { code: string; name: string }) {
    return apiClient
      .post<Department>(`/warehouses/${warehouseId}/departments`, payload)
      .then((r) => r.data)
  },
  update(id: string, payload: Partial<Department> & { code: string; name: string }) {
    return apiClient.put<Department>(`/departments/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/departments/${id}`).then(() => undefined)
  },
}

export const positionsApi = {
  listAll(opts: {
    q?: string
    status?: string
    departmentId?: string
    page?: number
    size?: number
  } = {}) {
    return apiClient
      .get<SpringPage<JobPosition>>('/positions', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
          departmentId: opts.departmentId || undefined,
        },
      })
      .then((r) => r.data)
  },
  list(
    departmentId: string,
    opts: { q?: string; status?: string; page?: number; size?: number } = {},
  ) {
    return apiClient
      .get<SpringPage<JobPosition>>(`/departments/${departmentId}/positions`, {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<JobPosition>(`/positions/${id}`).then((r) => r.data)
  },
  create(departmentId: string, payload: Partial<JobPosition> & { code: string; name: string }) {
    return apiClient
      .post<JobPosition>(`/departments/${departmentId}/positions`, payload)
      .then((r) => r.data)
  },
  update(id: string, payload: Partial<JobPosition> & { code: string; name: string }) {
    return apiClient.put<JobPosition>(`/positions/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/positions/${id}`).then(() => undefined)
  },
}
