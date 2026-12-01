export const TmsPermissions = {
  READ: 'TMS_READ',
  CREATE: 'TMS_CREATE',
  DISPATCH: 'TMS_DISPATCH',
  ASSIGN: 'TMS_ASSIGN',
  CANCEL: 'TMS_CANCEL',
  INCIDENT: 'TMS_INCIDENT',
  DASHBOARD: 'TMS_DASHBOARD',
  FLEET_MANAGE: 'TMS_FLEET_MANAGE',
} as const

export const TMS_SECTION_ANY = [
  TmsPermissions.READ,
  TmsPermissions.CREATE,
  TmsPermissions.DISPATCH,
  TmsPermissions.ASSIGN,
  TmsPermissions.CANCEL,
  TmsPermissions.INCIDENT,
  TmsPermissions.DASHBOARD,
  TmsPermissions.FLEET_MANAGE,
] as const