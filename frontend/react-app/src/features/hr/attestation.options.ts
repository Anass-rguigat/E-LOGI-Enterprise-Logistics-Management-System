export const ATTESTATION_TYPE_OPTIONS = [
  { value: '', label: 'Tous les types' },
  { value: 'TRAVAIL', label: 'Attestation de travail' },
  { value: 'SALAIRE', label: 'Attestation de salaire' },
  { value: 'REMUNERATION', label: 'Attestation de rémunération' },
  { value: 'PRESENCE', label: 'Attestation de présence' },
  { value: 'STAGE', label: 'Attestation de stage' },
  { value: 'FIN_TRAVAIL', label: 'Attestation de fin de travail' },
  { value: 'CESSATION_ACTIVITE', label: "Attestation de cessation d'activité" },
  { value: 'FONCTION', label: 'Attestation de fonction' },
  { value: 'ANCIENNETE', label: "Attestation d'ancienneté" },
  { value: 'CONGE', label: 'Attestation de congé' },
  { value: 'REPRISE_TRAVAIL', label: 'Attestation de reprise du travail' },
] as const

export const ATTESTATION_TYPE_FORM_OPTIONS = ATTESTATION_TYPE_OPTIONS.filter((o) => o.value !== '')

export type AttestationTypeCode = Exclude<(typeof ATTESTATION_TYPE_OPTIONS)[number]['value'], ''>

export function attestationRequiresSalary(type: string) {
  return type === 'SALAIRE' || type === 'REMUNERATION'
}

export function attestationRequiresPeriod(type: string) {
  return type === 'PRESENCE' || type === 'CONGE' || type === 'STAGE'
}

export function attestationRequiresReturnDate(type: string) {
  return type === 'REPRISE_TRAVAIL'
}

export function attestationRequiresEndReason(type: string) {
  return type === 'FIN_TRAVAIL' || type === 'CESSATION_ACTIVITE'
}
