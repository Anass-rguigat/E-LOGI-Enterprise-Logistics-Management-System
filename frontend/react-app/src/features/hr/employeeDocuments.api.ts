import { apiClient } from '../../core/auth/apiClient'
import type { EmployeeDocument } from '../../core/api/page.types'

export type EmployeeDocumentMeta = {
  title?: string
  documentNumber?: string
  issuedOn?: string | null
  expiresOn?: string | null
  notes?: string
}

export const employeeDocumentsApi = {
  search(opts: { employeeId?: string; documentTypeId?: string } = {}) {
    return apiClient
      .get<EmployeeDocument[]>('/employee-documents', {
        params: {
          employeeId: opts.employeeId || undefined,
          documentTypeId: opts.documentTypeId || undefined,
        },
      })
      .then((r) => r.data)
  },

  list(employeeId: string) {
    return apiClient
      .get<EmployeeDocument[]>(`/employees/${employeeId}/documents`)
      .then((r) => r.data)
  },

  get(employeeId: string, documentId: string) {
    return apiClient
      .get<EmployeeDocument>(`/employees/${employeeId}/documents/${documentId}`)
      .then((r) => r.data)
  },

  upload(
    employeeId: string,
    opts: {
      documentTypeId: string
      file: File
      title?: string
      issuedOn?: string
      expiresOn?: string
      notes?: string
    },
  ) {
    const body = new FormData()
    body.append('file', opts.file)
    return apiClient
      .post<EmployeeDocument>(`/employees/${employeeId}/documents`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        params: {
          documentTypeId: opts.documentTypeId,
          title: opts.title || undefined,
          issuedOn: opts.issuedOn || undefined,
          expiresOn: opts.expiresOn || undefined,
          notes: opts.notes || undefined,
        },
      })
      .then((r) => r.data)
  },

  update(employeeId: string, documentId: string, payload: EmployeeDocumentMeta) {
    return apiClient
      .put<EmployeeDocument>(`/employees/${employeeId}/documents/${documentId}`, payload)
      .then((r) => r.data)
  },

  remove(employeeId: string, documentId: string) {
    return apiClient.delete(`/employees/${employeeId}/documents/${documentId}`).then(() => undefined)
  },

  async download(fileUrl: string, filename: string) {
    const path = fileUrl.startsWith('/api/v1') ? fileUrl.slice('/api/v1'.length) : fileUrl
    const response = await apiClient.get(path, { responseType: 'blob' })
    const blobUrl = URL.createObjectURL(response.data)
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = filename || 'document'
    anchor.click()
    URL.revokeObjectURL(blobUrl)
  },
}
