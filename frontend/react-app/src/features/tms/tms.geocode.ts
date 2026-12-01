export type GeocodeHit = {
  id: string
  label: string
  address: string
  city: string
  country: string
  lat: number
  lng: number
}

type NominatimItem = {
  place_id: number
  display_name: string
  lat: string
  lon: string
  address?: {
    road?: string
    house_number?: string
    suburb?: string
    city?: string
    town?: string
    village?: string
    municipality?: string
    state?: string
    country?: string
    country_code?: string
  }
}

const NOMINATIM_HEADERS = {
  Accept: 'application/json',
}

function formatStreet(a: NominatimItem['address']): string {
  if (!a) return ''
  const parts = [a.house_number, a.road, a.suburb].filter(Boolean)
  return parts.join(' ')
}

function formatCity(a: NominatimItem['address']): string {
  if (!a) return ''
  return a.city || a.town || a.village || a.municipality || a.state || ''
}

function toHit(item: NominatimItem): GeocodeHit {
  const address = formatStreet(item.address) || item.display_name.split(',')[0] || item.display_name
  return {
    id: String(item.place_id),
    label: item.display_name,
    address,
    city: formatCity(item.address),
    country: item.address?.country || item.address?.country_code?.toUpperCase() || '',
    lat: Number(item.lat),
    lng: Number(item.lon),
  }
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<GeocodeHit[]> {
  const q = query.trim()
  if (q.length < 3) return []
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'json')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('limit', '6')
  url.searchParams.set('q', q)
  const res = await fetch(url.toString(), { headers: NOMINATIM_HEADERS, signal })
  if (!res.ok) throw new Error('Address search failed')
  const data = (await res.json()) as NominatimItem[]
  return data.map(toHit)
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<GeocodeHit | null> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.searchParams.set('format', 'json')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lon', String(lng))
  const res = await fetch(url.toString(), { headers: NOMINATIM_HEADERS, signal })
  if (!res.ok) return null
  const data = (await res.json()) as NominatimItem & { error?: string }
  if (data.error) return null
  return toHit(data)
}
