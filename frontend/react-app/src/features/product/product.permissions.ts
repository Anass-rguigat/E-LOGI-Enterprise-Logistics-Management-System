export const ProductPermissions = {
  CREATE: 'PRODUCT_CREATE',
  READ: 'PRODUCT_READ',
  UPDATE: 'PRODUCT_UPDATE',
  DELETE: 'PRODUCT_DELETE',
  CATEGORY_MANAGE: 'PRODUCT_CATEGORY_MANAGE',
} as const

export const PRODUCT_SECTION_ANY = [
  ProductPermissions.READ,
  ProductPermissions.CREATE,
  ProductPermissions.UPDATE,
  ProductPermissions.DELETE,
  ProductPermissions.CATEGORY_MANAGE,
] as const
