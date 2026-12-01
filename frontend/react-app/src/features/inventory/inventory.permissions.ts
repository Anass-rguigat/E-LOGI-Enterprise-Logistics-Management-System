export const InventoryPermissions = {
  READ: 'STOCK_READ',
  ADJUST: 'STOCK_ADJUST',
  MOVE: 'STOCK_MOVE',
  RESERVE: 'STOCK_RESERVE',
  ALERT_READ: 'STOCK_ALERT_READ',
} as const

export const INVENTORY_SECTION_ANY = [
  InventoryPermissions.READ,
  InventoryPermissions.ADJUST,
  InventoryPermissions.MOVE,
  InventoryPermissions.RESERVE,
  InventoryPermissions.ALERT_READ,
] as const
