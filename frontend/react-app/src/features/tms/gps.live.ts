/** Shared live-GPS status helpers (driver + manager). */

export const LIVE_MAX_AGE_MS = 45_000
export const INTERRUPTED_MAX_AGE_MS = 300_000

export type FixQuality = 'PRECISE' | 'APPROXIMATE' | 'UNRELIABLE' | 'UNKNOWN'
export type TrackingStatus = 'LIVE' | 'INTERRUPTED' | 'OUTDATED' | 'OFFLINE'

export function fixQualityFromAccuracy(accuracyM: number | null | undefined): FixQuality {
  if (accuracyM == null || !Number.isFinite(accuracyM) || accuracyM <= 0) return 'UNKNOWN'
  if (accuracyM <= 50) return 'PRECISE'
  if (accuracyM <= 200) return 'APPROXIMATE'
  return 'UNRELIABLE'
}

export function trackingStatusFromSeen(
  hasFix: boolean,
  lastSeenAt: string | null | undefined,
  gpsEnabled = true,
): TrackingStatus {
  if (!gpsEnabled || !hasFix || !lastSeenAt) return 'OFFLINE'
  const age = Date.now() - new Date(lastSeenAt).getTime()
  if (!Number.isFinite(age) || age < 0) return 'OFFLINE'
  if (age <= LIVE_MAX_AGE_MS) return 'LIVE'
  if (age <= INTERRUPTED_MAX_AGE_MS) return 'INTERRUPTED'
  return 'OUTDATED'
}

export function trackingStatusLabel(status: TrackingStatus): string {
  switch (status) {
    case 'LIVE':
      return 'Live'
    case 'INTERRUPTED':
      return 'Interrupted'
    case 'OUTDATED':
      return 'Outdated'
    default:
      return 'Offline'
  }
}

export function fixQualityLabel(q: FixQuality): string {
  switch (q) {
    case 'PRECISE':
      return 'Precise GPS'
    case 'APPROXIMATE':
      return 'Approximate'
    case 'UNRELIABLE':
      return 'Unreliable (±weak)'
    default:
      return 'Unknown accuracy'
  }
}

export type VehicleLivePatch = {
  vehicleId?: string
  tripId?: string | null
  latitude?: number | string
  longitude?: number | string
  recordedAt?: string
  speedKmh?: number | string | null
  headingDeg?: number | string | null
  accuracyM?: number | string | null
  fixQuality?: string
  trackingStatus?: string
  source?: string
  event?: string
}

const QUEUE_KEY = 'elogi.tms.gps.offlineQueue'

export type QueuedFix = {
  driverId: string
  latitude: number
  longitude: number
  speedKmh: number | null
  headingDeg: number | null
  accuracyM: number | null
  recordedAt: string
}

export function loadOfflineQueue(): QueuedFix[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as QueuedFix[]
    return Array.isArray(parsed) ? parsed.slice(-200) : []
  } catch {
    return []
  }
}

export function saveOfflineQueue(items: QueuedFix[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-200)))
  } catch {
    /* ignore quota */
  }
}

export function enqueueOfflineFix(fix: QueuedFix) {
  const q = loadOfflineQueue()
  q.push(fix)
  saveOfflineQueue(q)
}

export function clearOfflineQueue() {
  saveOfflineQueue([])
}
