export const ORG_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const

export const WAREHOUSE_STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
] as const

export const WAREHOUSE_STATUS_FORM = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
] as const

export const DEPARTMENT_STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const

export const DEPARTMENT_STATUS_FORM = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const

export const POSITION_STATUS_FORM = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const

export const FUNCTION_TYPE_OPTIONS = [
  { value: 'RECEIVING', label: 'Receiving' },
  { value: 'PUTAWAY', label: 'Putaway' },
  { value: 'PICKING', label: 'Picking' },
  { value: 'PACKING', label: 'Packing' },
  { value: 'SHIPPING', label: 'Shipping' },
  { value: 'INVENTORY', label: 'Inventory' },
  { value: 'QUALITY', label: 'Quality' },
  { value: 'RETURNS', label: 'Returns' },
  { value: 'ADMIN', label: 'Admin' },
] as const

export const JOB_FAMILY_OPTIONS = [
  { value: 'OPERATIONS', label: 'Operations' },
  { value: 'SUPERVISION', label: 'Supervision' },
  { value: 'QUALITY', label: 'Quality' },
  { value: 'ADMIN', label: 'Admin' },
] as const

export const SENIORITY_OPTIONS = [
  { value: 'JUNIOR', label: 'Junior' },
  { value: 'STANDARD', label: 'Standard' },
  { value: 'SENIOR', label: 'Senior' },
  { value: 'LEAD', label: 'Lead' },
] as const

export const SHIFT_PATTERN_OPTIONS = [
  { value: 'DAY', label: 'Day' },
  { value: 'NIGHT', label: 'Night' },
  { value: 'ROTATING', label: 'Rotating' },
] as const
