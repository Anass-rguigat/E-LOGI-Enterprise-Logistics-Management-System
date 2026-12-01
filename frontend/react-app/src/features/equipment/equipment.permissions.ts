export const EquipmentPermissions = {
  READ: 'EQUIPMENT_READ',
  CREATE: 'EQUIPMENT_CREATE',
  UPDATE: 'EQUIPMENT_UPDATE',
  DELETE: 'EQUIPMENT_DELETE',
  MAINTAIN: 'EQUIPMENT_MAINTAIN',
} as const

export const EQUIPMENT_SECTION_ANY = [
  EquipmentPermissions.READ,
  EquipmentPermissions.CREATE,
  EquipmentPermissions.UPDATE,
  EquipmentPermissions.DELETE,
  EquipmentPermissions.MAINTAIN,
] as const