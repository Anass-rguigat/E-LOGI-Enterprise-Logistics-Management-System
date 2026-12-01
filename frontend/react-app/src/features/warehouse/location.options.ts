export const ZONE_TYPE_OPTIONS = [
  { value: 'RECEIVING', label: 'Receiving' },
  { value: 'STORAGE', label: 'Storage' },
  { value: 'PICKING', label: 'Picking' },
  { value: 'PACKING', label: 'Packing' },
  { value: 'SHIPPING', label: 'Shipping' },
  { value: 'STAGING', label: 'Staging' },
  { value: 'COLD', label: 'Cold' },
  { value: 'HAZMAT', label: 'Hazmat' },
  { value: 'RETURNS', label: 'Returns' },
  { value: 'DAMAGED', label: 'Damaged goods' },
  { value: 'QUARANTINE', label: 'Quarantine' },
  { value: 'TRANSIT', label: 'Transit' },
  { value: 'OTHER', label: 'Other' },
] as const

export const LOCATION_TYPE_OPTIONS = [
  { value: 'BIN', label: 'Bin' },
  { value: 'PALLET', label: 'Pallet' },
  { value: 'FLOOR', label: 'Floor' },
  { value: 'STAGING', label: 'Staging' },
  { value: 'DAMAGED', label: 'Damaged goods' },
  { value: 'QUARANTINE', label: 'Quarantine' },
  { value: 'TRANSIT', label: 'Transit' },
] as const

export const LOCATION_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'HOLD', label: 'Hold' },
] as const

/** Allowed location types per zone type (mirrors backend ZoneOpsRules). */
export const LOCATION_TYPES_BY_ZONE: Record<string, string[]> = {
  RECEIVING: ['STAGING', 'FLOOR', 'TRANSIT'],
  SHIPPING: ['STAGING', 'FLOOR', 'TRANSIT'],
  PACKING: ['STAGING', 'FLOOR', 'BIN'],
  PICKING: ['BIN', 'PALLET', 'FLOOR'],
  STORAGE: ['BIN', 'PALLET', 'FLOOR', 'STAGING'],
  COLD: ['BIN', 'PALLET', 'FLOOR', 'STAGING'],
  HAZMAT: ['BIN', 'PALLET', 'FLOOR', 'STAGING'],
  OTHER: ['BIN', 'PALLET', 'FLOOR', 'STAGING'],
  STAGING: ['STAGING', 'FLOOR', 'BIN', 'TRANSIT'],
  RETURNS: ['STAGING', 'FLOOR', 'BIN', 'TRANSIT'],
  DAMAGED: ['DAMAGED'],
  QUARANTINE: ['QUARANTINE'],
  TRANSIT: ['TRANSIT'],
}
