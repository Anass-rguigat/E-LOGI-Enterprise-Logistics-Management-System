export const AttestationPermissions = {
  READ: 'ATTESTATION_READ',
  GENERATE: 'ATTESTATION_GENERATE',
} as const

export const ATTESTATION_SECTION_ANY = [
  AttestationPermissions.READ,
  AttestationPermissions.GENERATE,
] as const
