export const CountPermissions = {
  READ: 'COUNT_READ',
  CREATE: 'COUNT_CREATE',
  VALIDATE: 'COUNT_VALIDATE',
  APPROVE: 'COUNT_APPROVE',
  POST: 'COUNT_POST',
  CANCEL: 'COUNT_CANCEL',
} as const

export const COUNT_SECTION_ANY = [
  CountPermissions.READ,
  CountPermissions.CREATE,
  CountPermissions.VALIDATE,
  CountPermissions.APPROVE,
  CountPermissions.POST,
  CountPermissions.CANCEL,
] as const
