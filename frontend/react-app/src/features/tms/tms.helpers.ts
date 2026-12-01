import type { TmsPriority, TmsServiceType } from './tms.api'

export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function datetimeLocalToIso(value: string): string | undefined {
  if (!value.trim()) return undefined
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString()
}

export function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function startOfWeek(d: Date) {
  const x = startOfDay(d)
  const day = x.getDay()
  const diff = day === 0 ? -6 : 1 - day
  return addDays(x, diff)
}

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString()
}

export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const a = formatDateTime(start)
  const b = formatDateTime(end)
  if (a && b) return `${a} → ${b}`
  if (a) return `From ${a}`
  if (b) return `Until ${b}`
  return ''
}

export function hasCargoCapacity(opts: {
  cargoDescription?: string | null
  weightKg?: number | null
  volumeM3?: number | null
  packageCount?: number | null
  palletCount?: number | null
}): boolean {
  const cargo = (opts.cargoDescription || '').trim()
  const weight = opts.weightKg ?? 0
  const volume = opts.volumeM3 ?? 0
  const packages = opts.packageCount ?? 0
  const pallets = opts.palletCount ?? 0
  return Boolean(cargo) && (weight > 0 || volume > 0 || packages > 0 || pallets > 0)
}

export const PRIORITY_BADGE_VARIANT: Record<
  TmsPriority,
  'outline' | 'secondary' | 'warning' | 'destructive'
> = {
  LOW: 'outline',
  NORMAL: 'secondary',
  HIGH: 'warning',
  URGENT: 'destructive',
}

export const PRIORITY_LABEL: Record<TmsPriority, string> = {
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
}

export const SERVICE_TYPE_LABEL: Record<TmsServiceType, string> = {
  STANDARD: 'Standard',
  EXPRESS: 'Express',
  SAME_DAY: 'Same day',
  SCHEDULED: 'Scheduled',
}

export function locShortLabel(
  locations: Map<string, { code: string; name: string }>,
  id: string | null | undefined,
): string {
  if (!id) return '—'
  const l = locations.get(id)
  if (!l) return id.slice(0, 8)
  return `${l.code} → ${l.name}`.length > 28 ? l.code : `${l.code} · ${l.name}`
}

export function routeLabel(
  locations: Map<string, { code: string; name: string }>,
  originId: string | null | undefined,
  destId: string | null | undefined,
): string {
  const o = locShortLabel(locations, originId)
  const d = locShortLabel(locations, destId)
  if (o === '—' && d === '—') return '—'
  return `${o} → ${d}`
}

export function formatEtaMinutes(minutes: number | null | undefined): string {
  if (minutes == null || minutes < 0) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km == null || Number.isNaN(Number(km))) return ''
  return `${Number(km).toFixed(1)} km`
}

export const TRIP_STATUS_LABEL: Record<string, string> = {
  PLANNED: 'Planned',
  ASSIGNED: 'Assigned',
  LOADING: 'Loading',
  DISPATCHED: 'Dispatched',
  IN_TRANSIT: 'In transit',
  ARRIVED: 'Arrived',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const INCIDENT_CATEGORY_LABEL: Record<string, string> = {
  DELAY: 'Delay',
  DAMAGE: 'Damage',
  SAFETY: 'Safety',
  DOCUMENTATION: 'Documentation',
  CUSTOMS: 'Customs',
  VEHICLE: 'Vehicle',
  DRIVER: 'Driver',
  CARGO: 'Cargo',
  CUSTOMER: 'Customer',
  OTHER: 'Other',
}

export const INCIDENT_SEVERITY_LABEL: Record<string, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical',
}

export const INCIDENT_STATUS_LABEL: Record<string, string> = {
  OPEN: 'Open',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
}

export const INCIDENT_SEVERITY_BADGE: Record<
  string,
  'outline' | 'secondary' | 'warning' | 'destructive'
> = {
  LOW: 'outline',
  MEDIUM: 'secondary',
  HIGH: 'warning',
  CRITICAL: 'destructive',
}

export type TripTimelineTone = 'neutral' | 'progress' | 'success' | 'danger'

export const TRIP_EVENT_META: Record<
  string,
  { label: string; tone: TripTimelineTone }
> = {
  CREATED: { label: 'Created', tone: 'neutral' },
  SCHEDULED: { label: 'Scheduled', tone: 'progress' },
  ASSIGNED: { label: 'Fleet assigned', tone: 'progress' },
  STATUS_CHANGED: { label: 'Status updated', tone: 'progress' },
  STOP_UPDATED: { label: 'Stop updated', tone: 'progress' },
  SHIPMENT_ADDED: { label: 'Shipment attached', tone: 'progress' },
  SHIPMENT_REMOVED: { label: 'Shipment detached', tone: 'neutral' },
  DELIVERY_CONFIRMED: { label: 'Delivery confirmed', tone: 'success' },
  DELIVERY_FAILED: { label: 'Delivery failed', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  INCIDENT: { label: 'Incident', tone: 'danger' },
  NOTE: { label: 'Updated', tone: 'neutral' },
}

export function tripEventLabel(eventType: string, message?: string | null): string {
  const meta = TRIP_EVENT_META[eventType]
  if (eventType === 'STATUS_CHANGED' && message) {
    const match = message.match(/Status\s*->\s*([A-Z_]+)/i)
    if (match?.[1]) {
      const status = match[1].toUpperCase()
      return `Moved to ${TRIP_STATUS_LABEL[status] ?? status.replaceAll('_', ' ').toLowerCase()}`
    }
  }
  return meta?.label ?? eventType.replaceAll('_', ' ')
}

export function tripEventTone(eventType: string, message?: string | null): TripTimelineTone {
  if (eventType === 'STATUS_CHANGED' && message) {
    if (/COMPLETED/i.test(message)) return 'success'
    if (/CANCELLED/i.test(message)) return 'danger'
  }
  return TRIP_EVENT_META[eventType]?.tone ?? 'neutral'
}

export function tripEventDetail(eventType: string, message?: string | null): string {
  const raw = (message || '').trim()
  if (!raw) return ''
  if (eventType === 'STATUS_CHANGED' && /^Status\s*->/i.test(raw)) return ''
  if (eventType === 'CREATED' && /^Trip created$/i.test(raw)) return ''
  if (eventType === 'SCHEDULED' && /^Trip scheduled$/i.test(raw)) return ''
  if (eventType === 'ASSIGNED' && /^Vehicle and driver assigned$/i.test(raw)) return ''
  if (eventType === 'CANCELLED' && /^Trip cancelled$/i.test(raw)) return ''
  return raw
}

export function formatTimelineWhen(iso: string | null | undefined): { primary: string; secondary: string } {
  if (!iso) return { primary: '—', secondary: '' }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { primary: '—', secondary: '' }
  const now = Date.now()
  const diffMs = now - d.getTime()
  const abs = Math.abs(diffMs)
  const mins = Math.round(abs / 60_000)
  let relative: string
  if (mins < 1) relative = diffMs >= 0 ? 'Just now' : 'In a moment'
  else if (mins < 60) relative = diffMs >= 0 ? `${mins}m ago` : `In ${mins}m`
  else if (mins < 60 * 24) {
    const h = Math.round(mins / 60)
    relative = diffMs >= 0 ? `${h}h ago` : `In ${h}h`
  } else {
    const days = Math.round(mins / (60 * 24))
    relative = diffMs >= 0 ? `${days}d ago` : `In ${days}d`
  }
  return {
    primary: relative,
    secondary: d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  }
}