import { apiClient } from '../../core/auth/apiClient'
import type { DocumentType, SpringPage } from '../../core/api/page.types'

export type DocumentTypePayload = {
  code: string
  name: string
  description?: string
  required?: boolean
  maxSizeBytes?: number | null
  allowedContentTypes?: string
  active?: boolean
}

export const documentTypesApi = {
  list(opts: { q?: string; active?: boolean; page?: number; size?: number } = {}) {
    return apiClient
      .get<SpringPage<DocumentType>>('/document-types', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 50,
          q: opts.q || undefined,
          active: opts.active,
        },
      })
      .then((r) => r.data)
  },

  listActive() {
    return apiClient.get<DocumentType[]>('/document-types/active').then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<DocumentType>(`/document-types/${id}`).then((r) => r.data)
  },

  create(payload: DocumentTypePayload) {
    return apiClient.post<DocumentType>('/document-types', payload).then((r) => r.data)
  },

  update(id: string, payload: DocumentTypePayload) {
    return apiClient.put<DocumentType>(`/document-types/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/document-types/${id}`).then(() => undefined)
  },
}
