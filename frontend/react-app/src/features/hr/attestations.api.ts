import { apiClient } from '../../core/auth/apiClient'
import type { SpringPage } from '../../core/api/page.types'

export type Attestation = {
  id: string
  reference: string
  attestationType: string
  attestationTitle: string
  employeeId: string
  employeeNumber: string | null
  employeeName: string | null
  issueDate: string
  issuePlace: string | null
  purpose: string | null
  fileId: string
  fileUrl: string
  generatedByUserId: string | null
  createdAt: string
  updatedAt: string
}

export type GenerateAttestationPayload = {
  employeeId: string
  attestationType: string
  issuePlace?: string
  issueDate?: string
  purpose?: string
  destinataire?: string
  salaryAmount?: number | null
  salaryCurrency?: string
  salaryPeriod?: string
  benefitsDescription?: string
  periodFrom?: string
  periodTo?: string
  leaveTypeLabel?: string
  functionTitle?: string
  functionDescription?: string
  stageSchool?: string
  stageSupervisor?: string
  endReason?: string
  seniorityYears?: number | null
  seniorityMonths?: number | null
  returnDate?: string
  signatoryName?: string
  signatoryTitle?: string
  customNotes?: string
}

export const attestationsApi = {
  types() {
    return apiClient
      .get<Array<{ code: string; title: string }>>('/attestations/types')
      .then((r) => r.data)
  },

  list(opts: {
    q?: string
    type?: string
    employeeId?: string
    page?: number
    size?: number
  } = {}) {
    return apiClient
      .get<SpringPage<Attestation>>('/attestations', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          type: opts.type || undefined,
          employeeId: opts.employeeId || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<Attestation>(`/attestations/${id}`).then((r) => r.data)
  },

  generate(payload: GenerateAttestationPayload) {
    return apiClient.post<Attestation>('/attestations', payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/attestations/${id}`).then(() => undefined)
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
