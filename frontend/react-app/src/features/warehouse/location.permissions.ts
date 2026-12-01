export const LocationPermissions = {
  READ: 'LOCATION_READ',
  MANAGE: 'LOCATION_MANAGE',
} as const

export const LOCATION_SECTION_ANY = [
  LocationPermissions.READ,
  LocationPermissions.MANAGE,
] as const
