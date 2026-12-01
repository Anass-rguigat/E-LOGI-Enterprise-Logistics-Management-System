export const ReceptionPermissions = {
  READ: 'RECEPTION_READ',
  CREATE: 'RECEPTION_CREATE',
  VALIDATE: 'RECEPTION_VALIDATE',
  APPROVE: 'RECEPTION_APPROVE',
  POST: 'RECEPTION_POST',
  CANCEL: 'RECEPTION_CANCEL',
} as const

export const RECEPTION_SECTION_ANY = [
  ReceptionPermissions.READ,
  ReceptionPermissions.CREATE,
  ReceptionPermissions.VALIDATE,
  ReceptionPermissions.APPROVE,
  ReceptionPermissions.POST,
  ReceptionPermissions.CANCEL,
] as const
