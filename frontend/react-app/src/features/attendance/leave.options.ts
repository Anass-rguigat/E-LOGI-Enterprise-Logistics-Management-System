export const LEAVE_TYPE_OPTIONS = [
  { value: '', label: 'Any type' },
  { value: 'ANNUAL', label: 'Annual' },
  { value: 'SICK', label: 'Sick' },
  { value: 'UNPAID', label: 'Unpaid' },
  { value: 'OTHER', label: 'Other' },
] as const

export const LEAVE_TYPE_FORM_OPTIONS = LEAVE_TYPE_OPTIONS.filter((o) => o.value !== '')

export const LEAVE_STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
] as const
