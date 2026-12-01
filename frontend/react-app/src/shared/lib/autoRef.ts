/** Client-side document references when the backend does not assign one. */

function pad(n: number, len = 2) {
  return String(n).padStart(len, '0')
}

export function stamp(): string {
  const d = new Date()
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  )
}

export function autoMovementReference(movementType: string): string {
  return `${movementType}-${stamp()}`
}

export function autoReceptionExternalRef(): string {
  return `ASN-${stamp()}`
}

export function autoArrivalExternalRef(): string {
  return `EA-${stamp()}`
}

export function autoTaskReference(taskType: string): string {
  return `${taskType}-${stamp()}`
}

export function autoTaskTitle(taskType: string, warehouseName: string): string {
  const label = taskType
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
  return `${label} · ${warehouseName}`
}
