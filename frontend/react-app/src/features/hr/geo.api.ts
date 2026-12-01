import { apiClient } from '../../core/auth/apiClient'

export type GeoOption = {
  value: string
  label: string
  /** Suggested IANA timezone when option is a city */
  timezone?: string | null
}

export const geoApi = {
  countries() {
    return apiClient.get<GeoOption[]>('/geo/countries').then((r) => r.data)
  },
  nationalities() {
    return apiClient.get<GeoOption[]>('/geo/nationalities').then((r) => r.data)
  },
  regions(countryCode: string) {
    return apiClient
      .get<GeoOption[]>('/geo/regions', { params: { countryCode } })
      .then((r) => r.data)
  },
  cities(countryCode: string, region: string) {
    return apiClient
      .get<GeoOption[]>('/geo/cities', { params: { countryCode, region } })
      .then((r) => r.data)
  },
  postalCodes(countryCode: string, region: string, city: string) {
    return apiClient
      .get<GeoOption[]>('/geo/postal-codes', { params: { countryCode, region, city } })
      .then((r) => r.data)
  },
  /** Full world IANA timezone list */
  timezones() {
    return apiClient.get<GeoOption[]>('/geo/timezones').then((r) => r.data)
  },
}
