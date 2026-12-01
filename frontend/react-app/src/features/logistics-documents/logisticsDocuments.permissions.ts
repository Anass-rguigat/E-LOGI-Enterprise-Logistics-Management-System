export const LogisticsDocumentPermissions = {
  READ: 'LOGISTICS_DOC_READ',
  GENERATE: 'LOGISTICS_DOC_GENERATE',
  VALIDATE: 'LOGISTICS_DOC_VALIDATE',
  ARCHIVE: 'LOGISTICS_DOC_ARCHIVE',
  MANAGE: 'LOGISTICS_DOC_MANAGE',
} as const

export const LOGISTICS_DOC_SECTION_ANY = [
  LogisticsDocumentPermissions.READ,
  LogisticsDocumentPermissions.GENERATE,
  LogisticsDocumentPermissions.VALIDATE,
  LogisticsDocumentPermissions.ARCHIVE,
  LogisticsDocumentPermissions.MANAGE,
] as const