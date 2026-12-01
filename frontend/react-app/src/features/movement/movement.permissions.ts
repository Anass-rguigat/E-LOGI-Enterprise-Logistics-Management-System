export const MovementPermissions = {
  READ: 'WH_MOVE_READ',
  CREATE: 'WH_MOVE_CREATE',
  VALIDATE: 'WH_MOVE_VALIDATE',
  APPROVE: 'WH_MOVE_APPROVE',
  POST: 'WH_MOVE_POST',
  CANCEL: 'WH_MOVE_CANCEL',
} as const

export const MOVEMENT_SECTION_ANY = [
  MovementPermissions.READ,
  MovementPermissions.CREATE,
  MovementPermissions.VALIDATE,
  MovementPermissions.APPROVE,
  MovementPermissions.POST,
  MovementPermissions.CANCEL,
] as const
