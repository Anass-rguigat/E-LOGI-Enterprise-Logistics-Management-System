import { apiClient } from '../../core/auth/apiClient'
import type {
  CapacitySummary,
  StorageAisle,
  StorageArea,
  StorageLocation,
  StorageRack,
  StorageShelf,
  StorageZone,
  StructureLayout,
  StructureSummary,
} from '../../core/api/page.types'

export type ZonePayload = {
  code?: string
  name: string
  zoneType?: string
  active?: boolean
  mapX?: number | null
  mapY?: number | null
  mapW?: number | null
  mapH?: number | null
  notes?: string
}

export type ZoneMapPayload = {
  mapX: number
  mapY: number
  mapW: number
  mapH: number
}

export type OccupancyPayload = {
  weightKg?: number | null
  volumeM3?: number | null
  qty?: number | null
  absolute?: boolean
}

export type AreaPayload = {
  code?: string
  name: string
  active?: boolean
  notes?: string
}

export type AislePayload = {
  code?: string
  name: string
  active?: boolean
  notes?: string
}

export type RackPayload = {
  code?: string
  name: string
  active?: boolean
  notes?: string
}

export type ShelfPayload = {
  code?: string
  name: string
  levelNo?: number | null
  active?: boolean
  notes?: string
}

export type LocationPayload = {
  code?: string
  name?: string
  locationType?: string
  status?: string
  maxWeightKg?: number | null
  maxVolumeM3?: number | null
  maxQty?: number | null
  notes?: string
}

export const warehouseStructureApi = {
  summary(warehouseId: string) {
    return apiClient
      .get<StructureSummary>(`/warehouses/${warehouseId}/structure/summary`)
      .then((r) => r.data)
  },

  capacity(warehouseId: string) {
    return apiClient
      .get<CapacitySummary>(`/warehouses/${warehouseId}/structure/capacity`)
      .then((r) => r.data)
  },

  layout(warehouseId: string) {
    return apiClient
      .get<StructureLayout>(`/warehouses/${warehouseId}/structure/layout`)
      .then((r) => r.data)
  },

  listZones(warehouseId: string) {
    return apiClient.get<StorageZone[]>(`/warehouses/${warehouseId}/zones`).then((r) => r.data)
  },

  createZone(warehouseId: string, payload: ZonePayload) {
    return apiClient
      .post<StorageZone>(`/warehouses/${warehouseId}/zones`, payload)
      .then((r) => r.data)
  },

  updateZone(zoneId: string, payload: ZonePayload) {
    return apiClient.put<StorageZone>(`/zones/${zoneId}`, payload).then((r) => r.data)
  },

  updateZoneMap(zoneId: string, payload: ZoneMapPayload) {
    return apiClient.put<StorageZone>(`/zones/${zoneId}/map`, payload).then((r) => r.data)
  },

  removeZone(zoneId: string) {
    return apiClient.delete(`/zones/${zoneId}`).then(() => undefined)
  },

  listAreas(zoneId: string) {
    return apiClient.get<StorageArea[]>(`/zones/${zoneId}/areas`).then((r) => r.data)
  },

  createArea(zoneId: string, payload: AreaPayload) {
    return apiClient.post<StorageArea>(`/zones/${zoneId}/areas`, payload).then((r) => r.data)
  },

  updateArea(areaId: string, payload: AreaPayload) {
    return apiClient.put<StorageArea>(`/areas/${areaId}`, payload).then((r) => r.data)
  },

  removeArea(areaId: string) {
    return apiClient.delete(`/areas/${areaId}`).then(() => undefined)
  },

  listAisles(areaId: string) {
    return apiClient.get<StorageAisle[]>(`/areas/${areaId}/aisles`).then((r) => r.data)
  },

  createAisle(areaId: string, payload: AislePayload) {
    return apiClient.post<StorageAisle>(`/areas/${areaId}/aisles`, payload).then((r) => r.data)
  },

  updateAisle(aisleId: string, payload: AislePayload) {
    return apiClient.put<StorageAisle>(`/aisles/${aisleId}`, payload).then((r) => r.data)
  },

  removeAisle(aisleId: string) {
    return apiClient.delete(`/aisles/${aisleId}`).then(() => undefined)
  },

  listRacks(aisleId: string) {
    return apiClient.get<StorageRack[]>(`/aisles/${aisleId}/racks`).then((r) => r.data)
  },

  createRack(aisleId: string, payload: RackPayload) {
    return apiClient.post<StorageRack>(`/aisles/${aisleId}/racks`, payload).then((r) => r.data)
  },

  updateRack(rackId: string, payload: RackPayload) {
    return apiClient.put<StorageRack>(`/racks/${rackId}`, payload).then((r) => r.data)
  },

  removeRack(rackId: string) {
    return apiClient.delete(`/racks/${rackId}`).then(() => undefined)
  },

  listShelves(rackId: string) {
    return apiClient.get<StorageShelf[]>(`/racks/${rackId}/shelves`).then((r) => r.data)
  },

  createShelf(rackId: string, payload: ShelfPayload) {
    return apiClient.post<StorageShelf>(`/racks/${rackId}/shelves`, payload).then((r) => r.data)
  },

  updateShelf(shelfId: string, payload: ShelfPayload) {
    return apiClient.put<StorageShelf>(`/shelves/${shelfId}`, payload).then((r) => r.data)
  },

  removeShelf(shelfId: string) {
    return apiClient.delete(`/shelves/${shelfId}`).then(() => undefined)
  },

  listLocationsByShelf(shelfId: string) {
    return apiClient
      .get<StorageLocation[]>(`/shelves/${shelfId}/locations`)
      .then((r) => r.data)
  },

  listLocationsByWarehouse(warehouseId: string) {
    return apiClient
      .get<StorageLocation[]>(`/warehouses/${warehouseId}/locations`)
      .then((r) => r.data)
  },

  createLocation(shelfId: string, payload: LocationPayload) {
    return apiClient
      .post<StorageLocation>(`/shelves/${shelfId}/locations`, payload)
      .then((r) => r.data)
  },

  updateLocation(locationId: string, payload: LocationPayload) {
    return apiClient
      .put<StorageLocation>(`/locations/${locationId}`, payload)
      .then((r) => r.data)
  },

  adjustOccupancy(locationId: string, payload: OccupancyPayload) {
    return apiClient
      .put<StorageLocation>(`/locations/${locationId}/occupancy`, payload)
      .then((r) => r.data)
  },

  holdLocation(locationId: string) {
    return apiClient
      .post<StorageLocation>(`/locations/${locationId}/hold`)
      .then((r) => r.data)
  },

  releaseLocation(locationId: string) {
    return apiClient
      .post<StorageLocation>(`/locations/${locationId}/release`)
      .then((r) => r.data)
  },

  removeLocation(locationId: string) {
    return apiClient.delete(`/locations/${locationId}`).then(() => undefined)
  },
}

/** Alias used by reception / movement / inventory ops pages. */
export const locationApi = warehouseStructureApi
