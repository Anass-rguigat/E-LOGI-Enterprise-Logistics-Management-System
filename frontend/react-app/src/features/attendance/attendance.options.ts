export const ATTENDANCE_STATUS_OPTIONS = [
  { value: '', label: 'Any attendance' },
  { value: 'PRESENT', label: 'Present' },
  { value: 'LATE', label: 'Late' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'ON_LEAVE', label: 'On leave' },
  { value: 'INCOMPLETE', label: 'Incomplete' },
  { value: 'EARLY_DEPARTURE', label: 'Early departure' },
  { value: 'OVERTIME', label: 'Overtime' },
  { value: 'REST_DAY', label: 'Rest day' },
  { value: 'HOLIDAY', label: 'Holiday' },
] as const

export const VALIDATION_STATUS_OPTIONS = [
  { value: '', label: 'Any validation' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PENDING_VALIDATION', label: 'Pending validation' },
  { value: 'VALIDATED', label: 'Validated' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CLOSED', label: 'Closed' },
] as const

export const CORRECTION_STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
] as const

export const WORK_SHIFT_ACTIVE_OPTIONS = [
  { value: '', label: 'Any' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
] as const
