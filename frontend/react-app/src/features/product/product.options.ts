export const PRODUCT_STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const

export const PRODUCT_STATUS_FORM = [
  {
    value: 'ACTIVE',
    label: 'Active — usable in warehouse operations',
  },
  {
    value: 'INACTIVE',
    label: 'Inactive — blocked from new receipts, picks and transfers',
  },
] as const

export const TRACKING_MODE_OPTIONS = [
  { value: 'NONE', label: 'None' },
  { value: 'LOT', label: 'Lot / batch' },
  { value: 'SERIAL', label: 'Serial' },
] as const

/** Stored as comma-separated codes in product.storageRequirements */
export const STORAGE_REQUIREMENT_OPTIONS = [
  { value: 'AMBIENT', label: 'Ambient / dry' },
  { value: 'COLD', label: 'Cold storage' },
  { value: 'FROZEN', label: 'Frozen' },
  { value: 'HAZMAT', label: 'Hazardous materials' },
  { value: 'HUMIDITY_CONTROLLED', label: 'Humidity controlled' },
  { value: 'FLAMMABLE', label: 'Flammable' },
  { value: 'FOOD_GRADE', label: 'Food grade' },
  { value: 'NO_STACK', label: 'Do not stack' },
  { value: 'HIGH_VALUE', label: 'High value / secure' },
] as const

export type StorageRequirementCode = (typeof STORAGE_REQUIREMENT_OPTIONS)[number]['value']

export function parseStorageRequirements(raw: string | null | undefined): StorageRequirementCode[] {
  if (!raw?.trim()) return []
  const known = new Set(STORAGE_REQUIREMENT_OPTIONS.map((o) => o.value))
  return raw
    .split(/[,;\n]+/)
    .map((part) => part.trim().toUpperCase())
    .filter((part): part is StorageRequirementCode => known.has(part as StorageRequirementCode))
}

export function formatStorageRequirements(codes: string[]): string {
  return codes.join(',')
}

export function storageRequirementLabels(raw: string | null | undefined): string[] {
  const codes = parseStorageRequirements(raw)
  const map = new Map(STORAGE_REQUIREMENT_OPTIONS.map((o) => [o.value, o.label]))
  return codes.map((code) => map.get(code) || code)
}
