/** Browser geolocation helpers (Chrome / Firefox / Brave — phone, tablet, laptop). */

export type LatLng = { lat: number; lng: number }

export type DeviceFix = LatLng & {
  accuracyM: number | null
  speedKmh: number | null
  headingDeg: number | null
  timestamp: number
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function bearingDeg(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const toDeg = (r: number) => (r * 180) / Math.PI
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const Δλ = toRad(b.lng - a.lng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

export function formatDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '—'
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(km < 10 ? 1 : 0)} km`
}

export function formatEta(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return '—'
  if (minutes < 1) return '< 1 min'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return `${h}h ${m}m`
}

export function compassLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return dirs[Math.round(deg / 45) % 8]
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

/**
 * Exact browser fix — latitude/longitude taken as-is from GeolocationCoordinates.
 * No snapping, no filtering, no “best fix”.
 */
export function parseDeviceFix(coords: GeolocationCoordinates, timestamp = Date.now()): DeviceFix | null {
  const lat = coords.latitude
  const lng = coords.longitude
  if (!isValidLatLng(lat, lng)) return null

  const accuracyRaw = coords.accuracy
  const accuracyM =
    typeof accuracyRaw === 'number' && Number.isFinite(accuracyRaw) && accuracyRaw > 0
      ? accuracyRaw
      : null

  const speedMs = coords.speed
  const heading = coords.heading
  return {
    lat,
    lng,
    accuracyM,
    speedKmh:
      speedMs != null && Number.isFinite(speedMs) && speedMs >= 0 ? speedMs * 3.6 : null,
    headingDeg:
      heading != null && Number.isFinite(heading) && heading >= 0 ? heading : null,
    timestamp,
  }
}

type OsrmRoute = {
  points: LatLng[]
  distanceKm: number
  durationMin: number
}

export async function fetchRoadToTarget(from: LatLng, to: LatLng): Promise<OsrmRoute | null> {
  if (!isValidLatLng(from.lat, from.lng) || !isValidLatLng(to.lat, to.lng)) return null
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${from.lng},${from.lat};${to.lng},${to.lat}` +
    `?overview=full&geometries=geojson`
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const data = (await res.json()) as {
      code?: string
      routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[]
    }
    if (data.code !== 'Ok' || !data.routes?.[0]) return null
    const route = data.routes[0]
    return {
      points: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
    }
  } catch {
    return null
  }
}

/**
 * Uber / WhatsApp-style web live share options:
 * - GPS chip when available (phones)
 * - never reuse a cached position
 * - long timeout so the browser can lock onto a precise fix
 */
export const LIVE_GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 60000,
}

/** Faster poll options for continuous force-refresh (still never cached). */
export const LIVE_GEO_POLL_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 15000,
}

export function mapsVerifyUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}`
}
