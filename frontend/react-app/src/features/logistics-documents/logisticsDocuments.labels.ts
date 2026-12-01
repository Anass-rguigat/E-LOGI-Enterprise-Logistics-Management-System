/** Human-readable labels for logistics documents (warehouse / transport operators). */

export const SOURCE_TYPE_LABELS: Record<string, { en: string; fr: string }> = {
  RECEPTION: { en: 'Goods reception', fr: 'Réception marchandises' },
  WAREHOUSE_MOVEMENT: { en: 'Warehouse movement', fr: 'Mouvement entrepôt' },
  INVENTORY_COUNT: { en: 'Inventory count', fr: 'Inventaire' },
  WAREHOUSE_TASK: { en: 'Warehouse task', fr: 'Tâche entrepôt' },
  TMS_REQUEST: { en: 'Transport order', fr: 'Ordre de transport' },
  TMS_TRIP: { en: 'Trip', fr: 'Tournée / voyage' },
  TMS_SHIPMENT: { en: 'Shipment', fr: 'Expédition' },
  TMS_LOADING_PLAN: { en: 'Loading plan', fr: 'Plan de chargement' },
  TMS_RETURN: { en: 'Return delivery', fr: 'Retour livraison' },
  TMS_INCIDENT: { en: 'Transport incident', fr: 'Incident transport' },
  STOCK_MOVEMENT_QUERY: { en: 'Stock movements', fr: 'Mouvements de stock' },
}

const STATUS_LABELS: Record<string, { en: string; fr: string }> = {
  DRAFT: { en: 'Draft', fr: 'Brouillon' },
  ISSUED: { en: 'Issued', fr: 'Émis' },
  VALIDATED: { en: 'Validated', fr: 'Validé' },
  SIGNED: { en: 'Signed', fr: 'Signé' },
  ARCHIVED: { en: 'Archived', fr: 'Archivé' },
  VOID: { en: 'Cancelled', fr: 'Annulé' },
  OPEN: { en: 'Open', fr: 'Ouvert' },
  PLANNED: { en: 'Planned', fr: 'Planifié' },
  IN_PROGRESS: { en: 'In progress', fr: 'En cours' },
  COMPLETED: { en: 'Completed', fr: 'Terminé' },
  CANCELLED: { en: 'Cancelled', fr: 'Annulé' },
  CANCELED: { en: 'Cancelled', fr: 'Annulé' },
  PENDING: { en: 'Pending', fr: 'En attente' },
  CONFIRMED: { en: 'Confirmed', fr: 'Confirmé' },
  DELIVERED: { en: 'Delivered', fr: 'Livré' },
  IN_TRANSIT: { en: 'In transit', fr: 'En transit' },
}

const META_KEY_LABELS: Record<string, { en: string; fr: string }> = {
  warehouseId: { en: 'Warehouse', fr: 'Entrepôt' },
  warehouseName: { en: 'Warehouse', fr: 'Entrepôt' },
  warehouseCode: { en: 'Warehouse code', fr: 'Code entrepôt' },
  receptionId: { en: 'Reception', fr: 'Réception' },
  receptionNumber: { en: 'Reception number', fr: 'N° réception' },
  movementId: { en: 'Movement', fr: 'Mouvement' },
  movementNumber: { en: 'Movement number', fr: 'N° mouvement' },
  movementType: { en: 'Movement type', fr: 'Type de mouvement' },
  countId: { en: 'Count', fr: 'Inventaire' },
  countNumber: { en: 'Count number', fr: 'N° inventaire' },
  taskId: { en: 'Task', fr: 'Tâche' },
  taskNumber: { en: 'Task number', fr: 'N° tâche' },
  taskType: { en: 'Task type', fr: 'Type de tâche' },
  tripId: { en: 'Trip', fr: 'Trajet' },
  tripNumber: { en: 'Trip number', fr: 'N° trajet' },
  shipmentId: { en: 'Shipment', fr: 'Expédition' },
  shipmentNumber: { en: 'Shipment number', fr: 'N° expédition' },
  planId: { en: 'Loading plan', fr: 'Plan de chargement' },
  planNumber: { en: 'Loading plan number', fr: 'N° plan' },
  requestId: { en: 'Transport order', fr: 'Ordre de transport' },
  requestNumber: { en: 'Transport order number', fr: 'N° ordre' },
  incidentId: { en: 'Incident', fr: 'Incident' },
  incidentNumber: { en: 'Incident number', fr: 'N° incident' },
  returnId: { en: 'Return', fr: 'Retour' },
  returnNumber: { en: 'Return number', fr: 'N° retour' },
  customerReference: { en: 'Customer reference', fr: 'Réf. client' },
  externalRef: { en: 'External reference', fr: 'Réf. externe' },
  carrierRef: { en: 'Carrier reference', fr: 'Réf. transporteur' },
  status: { en: 'Status', fr: 'Statut' },
  originCity: { en: 'Origin', fr: 'Origine' },
  destCity: { en: 'Destination', fr: 'Destination' },
  driverCode: { en: 'Driver', fr: 'Chauffeur' },
  vehicleCode: { en: 'Vehicle', fr: 'Véhicule' },
  plateNumber: { en: 'Plate', fr: 'Immatriculation' },
  title: { en: 'Title', fr: 'Titre' },
  reason: { en: 'Reason', fr: 'Motif' },
  notes: { en: 'Notes', fr: 'Notes' },
  lineCount: { en: 'Lines', fr: 'Lignes' },
  discrepancyCount: { en: 'Discrepancies', fr: 'Écarts' },
  packages: { en: 'Packages', fr: 'Colis' },
  pallets: { en: 'Pallets', fr: 'Palettes' },
}

const HIDDEN_META_KEYS = new Set([
  'warehouseId',
  'receptionId',
  'movementId',
  'countId',
  'taskId',
  'tripId',
  'shipmentId',
  'planId',
  'requestId',
  'incidentId',
  'returnId',
  'organisationId',
  'userId',
  'employeeId',
  'fileId',
  'fromWarehouseId',
  'toWarehouseId',
  'queryId',
])

function isFrenchLocale(): boolean {
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'fr'
  return lang.toLowerCase().startsWith('fr')
}

function pickLocaleLabel(entry: { en: string; fr: string } | undefined, fallback: string): string {
  if (!entry) return fallback
  return isFrenchLocale() ? entry.fr : entry.en
}

export function sourceTypeLabel(type: string | null | undefined): string {
  if (!type) return '—'
  const entry = SOURCE_TYPE_LABELS[type]
  if (entry) return pickLocaleLabel(entry, entry.en)
  return humanizeCode(type)
}

export function sourceTypeOptions(): Array<{ value: string; label: string }> {
  return Object.entries(SOURCE_TYPE_LABELS).map(([value, labels]) => ({
    value,
    label: pickLocaleLabel(labels, labels.en),
  }))
}

export function documentStatusLabel(status: string | null | undefined): string {
  if (!status) return '—'
  const entry = STATUS_LABELS[status]
  if (entry) return pickLocaleLabel(entry, entry.en)
  return humanizeCode(status)
}

/** Friendly label for any operational enum shown in selects / tables. */
export function operationStatusLabel(status: string | null | undefined): string {
  return documentStatusLabel(status)
}

export type DocumentStatusBadgeVariant =
  | 'success'
  | 'secondary'
  | 'outline'
  | 'default'

export function documentStatusBadgeVariant(
  status: string | null | undefined,
): DocumentStatusBadgeVariant {
  switch (status) {
    case 'ISSUED':
    case 'VALIDATED':
    case 'SIGNED':
    case 'COMPLETED':
    case 'DELIVERED':
    case 'CONFIRMED':
      return 'success'
    case 'ARCHIVED':
      return 'secondary'
    case 'VOID':
    case 'CANCELLED':
    case 'CANCELED':
      return 'outline'
    default:
      return 'secondary'
  }
}

export type MetadataRow = { label: string; value: string }

export function metadataRows(metadataJson: string | null | undefined): MetadataRow[] {
  if (!metadataJson?.trim()) return []
  try {
    const parsed = JSON.parse(metadataJson) as Record<string, unknown>
    return Object.entries(parsed)
      .filter(([key, value]) => {
        if (HIDDEN_META_KEYS.has(key)) return false
        if (value == null || value === '') return false
        if (typeof value === 'object') return false
        return true
      })
      .map(([key, value]) => ({
        label:
          pickLocaleLabel(META_KEY_LABELS[key], '') ||
          key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
        value: formatMetaValue(key, value),
      }))
  } catch {
    return []
  }
}

function formatMetaValue(key: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? (isFrenchLocale() ? 'Oui' : 'Yes') : isFrenchLocale() ? 'Non' : 'No'
  if (typeof value === 'number') return String(value)
  const text = String(value)
  if (key.toLowerCase().includes('status') || key.toLowerCase().includes('type')) {
    return documentStatusLabel(text) === '—' ? humanizeCode(text) : documentStatusLabel(text)
  }
  return text
}

function humanizeCode(raw: string): string {
  return raw
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase())
}
