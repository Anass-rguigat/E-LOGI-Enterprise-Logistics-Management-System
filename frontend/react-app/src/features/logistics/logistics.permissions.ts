export const LogisticsPermissions = {
  READ: 'LOGISTICS_READ',
  CREATE: 'LOGISTICS_CREATE',
  VALIDATE: 'LOGISTICS_VALIDATE',
  APPROVE: 'LOGISTICS_APPROVE',
  ASSIGN: 'LOGISTICS_ASSIGN',
  CANCEL: 'LOGISTICS_CANCEL',
  INCIDENT: 'LOGISTICS_INCIDENT',
  DASHBOARD: 'LOGISTICS_DASHBOARD',
  TEAM_MANAGE: 'LOGISTICS_TEAM_MANAGE',
} as const

export const LOGISTICS_SECTION_ANY = [
  LogisticsPermissions.READ,
  LogisticsPermissions.CREATE,
  LogisticsPermissions.VALIDATE,
  LogisticsPermissions.APPROVE,
  LogisticsPermissions.ASSIGN,
  LogisticsPermissions.CANCEL,
  LogisticsPermissions.INCIDENT,
  LogisticsPermissions.DASHBOARD,
  LogisticsPermissions.TEAM_MANAGE,
] as const
