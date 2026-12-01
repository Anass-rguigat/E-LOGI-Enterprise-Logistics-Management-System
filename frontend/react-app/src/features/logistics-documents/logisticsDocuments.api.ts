import { apiClient } from '../../core/auth/apiClient'
import type { SpringPage } from '../../core/api/page.types'

export type LogisticsDocument = {
  id: string
  organisationId: string
  number: string
  documentKind: string
  documentKindTitle: string | null
  sourceEntityType: string
  sourceEntityId: string
  sourceNumber: string
  title: string
  status: string
  versionNo: number
  fileId: string | null
  fileUrl: string | null
  warehouseId: string | null
  issuedAt: string
  issuedByUserId: string | null
  archivedAt: string | null
  validatedAt: string | null
  validatedByUserId: string | null
  signedAt: string | null
  signedByName: string
  signatureNote: string
  metadataJson: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type LogisticsDocAttachment = {
  id: string
  documentId: string
  fileId: string
  fileUrl: string
  label: string
  createdAt: string
}

export type GenerateLogisticsDocumentPayload = {
  organisationId: string
  documentKind: string
  sourceEntityType: string
  sourceEntityId: string
  forceNewVersion?: boolean
}

export const logisticsDocumentsApi = {
  kinds() {
    return apiClient
      .get<Array<{ code: string; title: string }>>('/logistics-documents/kinds')
      .then((r) => r.data)
  },

  list(opts: {
    organisationId: string
    kind?: string
    status?: string
    sourceEntityType?: string
    sourceEntityId?: string
    q?: string
    page?: number
    size?: number
  }) {
    return apiClient
      .get<SpringPage<LogisticsDocument>>('/logistics-documents', {
        params: {
          organisationId: opts.organisationId,
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          kind: opts.kind || undefined,
          status: opts.status || undefined,
          sourceEntityType: opts.sourceEntityType || undefined,
          sourceEntityId: opts.sourceEntityId || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<LogisticsDocument>(`/logistics-documents/${id}`).then((r) => r.data)
  },

  generate(payload: GenerateLogisticsDocumentPayload) {
    return apiClient
      .post<LogisticsDocument>('/logistics-documents/generate', payload)
      .then((r) => r.data)
  },

  validate(id: string) {
    return apiClient.post<LogisticsDocument>(`/logistics-documents/${id}/validate`).then((r) => r.data)
  },

  sign(id: string, body: { signedByName: string; signatureNote?: string }) {
    return apiClient.post<LogisticsDocument>(`/logistics-documents/${id}/sign`, body).then((r) => r.data)
  },

  archive(id: string) {
    return apiClient.post<LogisticsDocument>(`/logistics-documents/${id}/archive`).then((r) => r.data)
  },

  void(id: string) {
    return apiClient.post<LogisticsDocument>(`/logistics-documents/${id}/void`).then((r) => r.data)
  },

  attachments(documentId: string) {
    return apiClient
      .get<LogisticsDocAttachment[]>(`/logistics-documents/${documentId}/attachments`)
      .then((r) => r.data)
  },

  addAttachment(documentId: string, body: { fileId: string; label?: string }) {
    return apiClient
      .post<LogisticsDocAttachment>(`/logistics-documents/${documentId}/attachments`, body)
      .then((r) => r.data)
  },

  /** Authenticated PDF download (session cookies via apiClient — plain &lt;a href&gt; fails on Vite). */
  async download(fileUrl: string, filename: string) {
    const path = fileUrl.startsWith('/api/v1') ? fileUrl.slice('/api/v1'.length) : fileUrl
    const response = await apiClient.get(path, { responseType: 'blob' })
    const blobUrl = URL.createObjectURL(response.data)
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = filename || 'document.pdf'
    anchor.click()
    URL.revokeObjectURL(blobUrl)
  },
}