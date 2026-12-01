import { apiClient } from '../../core/auth/apiClient'

export type TmsPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
export type TmsServiceType = 'STANDARD' | 'EXPRESS' | 'SAME_DAY' | 'SCHEDULED'
export type TmsRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type TmsLocationType = 'WAREHOUSE' | 'SITE' | 'CUSTOMER' | 'SUPPLIER' | 'OTHER'

export type TmsShipmentStatus =
  | 'DRAFT'
  | 'READY'
  | 'GROUPED'
  | 'ASSIGNED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'FAILED'
  | 'CANCELLED'

export type TmsTripStatus =
  | 'PLANNED'
  | 'ASSIGNED'
  | 'LOADING'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'ARRIVED'
  | 'COMPLETED'
  | 'CANCELLED'

export type TmsStopType = 'ORIGIN' | 'STOP' | 'DESTINATION'
export type TmsStopStatus = 'PENDING' | 'ARRIVED' | 'DEPARTED' | 'SKIPPED' | 'FAILED'

export type TmsIncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type TmsIncidentStatus = 'OPEN' | 'ESCALATED' | 'RESOLVED'
export type TmsIncidentCategory =
  | 'DELAY'
  | 'DAMAGE'
  | 'SAFETY'
  | 'DOCUMENTATION'
  | 'CUSTOMS'
  | 'VEHICLE'
  | 'DRIVER'
  | 'CARGO'
  | 'CUSTOMER'
  | 'OTHER'

export type TmsModeCategory = 'LAND' | 'AIR' | 'SEA' | 'RAIL' | 'MULTIMODAL' | 'OTHER'

export type TmsMode = {
  id: string
  organisationId: string | null
  code: string
  name: string
  description: string
  category: TmsModeCategory
  avgSpeedKmh: number | null
  maxSpeedKmh: number | null
  costPerKm: number | null
  costPerHour: number | null
  co2GPerKm: number | null
  defaultLoadMinutes: number
  defaultUnloadMinutes: number
  transitBufferPct: number | null
  requiresDriver: boolean
  requiresVehicle: boolean
  hazmatAllowed: boolean
  refrigeratedCapable: boolean
  systemMode: boolean
  notes: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type TmsModePayload = {
  organisationId?: string
  code?: string
  name: string
  description?: string
  category?: TmsModeCategory
  avgSpeedKmh?: number | null
  maxSpeedKmh?: number | null
  costPerKm?: number | null
  costPerHour?: number | null
  co2GPerKm?: number | null
  defaultLoadMinutes?: number
  defaultUnloadMinutes?: number
  transitBufferPct?: number | null
  requiresDriver?: boolean
  requiresVehicle?: boolean
  hazmatAllowed?: boolean
  refrigeratedCapable?: boolean
  notes?: string
  active?: boolean
}

export type TmsLocation = {
  id: string
  organisationId: string
  code: string
  name: string
  locationType: TmsLocationType
  address: string | null
  city: string | null
  country: string | null
  latitude: number | null
  longitude: number | null
  warehouseId: string | null
  active: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsVehicleType = 'TRUCK' | 'VAN' | 'TRAILER' | 'REEFER' | 'TANKER' | 'PICKUP' | 'OTHER'
export type TmsFuelType = 'DIESEL' | 'PETROL' | 'ELECTRIC' | 'HYBRID' | 'CNG' | 'OTHER'
export type TmsVehicleOpsStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'OUT_OF_SERVICE'
export type TmsGpsProvider = 'NONE' | 'MOBILE' | 'GENERIC' | 'TRACCAR' | 'FLEETCOMPLETE' | 'OTHER'
export type TmsGeofenceTrigger = 'ENTER' | 'EXIT' | 'BOTH'
export type TmsTrackingAlertType =
  | 'DELAY'
  | 'GEOFENCE_ENTER'
  | 'GEOFENCE_EXIT'
  | 'DEPARTURE'
  | 'ARRIVAL'
  | 'GPS_OFFLINE'

export type TmsVehicleDocType =
  | 'INSURANCE'
  | 'REGISTRATION'
  | 'TECHNICAL_INSPECTION'
  | 'PERMIT'
  | 'OWNERSHIP'
  | 'OTHER'

export type TmsVehicle = {
  id: string
  organisationId: string
  code: string
  plateNumber: string
  name: string | null
  modeId: string
  vehicleType: TmsVehicleType
  make: string
  model: string
  modelYear: number | null
  vin: string
  color: string
  maxWeightKg: number | null
  maxVolumeM3: number | null
  maxPallets: number
  lengthM: number | null
  widthM: number | null
  heightM: number | null
  fuelType: TmsFuelType
  fuelCapacityL: number | null
  odometerKm: number | null
  operationalStatus: TmsVehicleOpsStatus
  homeLocationId: string | null
  insuranceExpiry: string | null
  registrationExpiry: string | null
  technicalInspectionExpiry: string | null
  lastServiceAt: string | null
  nextServiceAt: string | null
  gpsDeviceId: string
  gpsProvider: TmsGpsProvider
  gpsLastSeenAt: string | null
  gpsLastLat: number | null
  gpsLastLng: number | null
  active: boolean
  availableForAssignment: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsVehiclePayload = {
  organisationId?: string
  code?: string
  plateNumber: string
  name?: string
  modeId: string
  vehicleType?: TmsVehicleType
  make?: string
  model?: string
  modelYear?: number | null
  vin?: string
  color?: string
  maxWeightKg?: number | null
  maxVolumeM3?: number | null
  maxPallets?: number
  lengthM?: number | null
  widthM?: number | null
  heightM?: number | null
  fuelType?: TmsFuelType
  fuelCapacityL?: number | null
  odometerKm?: number | null
  operationalStatus?: TmsVehicleOpsStatus
  homeLocationId?: string | null
  insuranceExpiry?: string | null
  registrationExpiry?: string | null
  technicalInspectionExpiry?: string | null
  lastServiceAt?: string | null
  nextServiceAt?: string | null
  gpsDeviceId?: string
  gpsProvider?: TmsGpsProvider
  active?: boolean
  notes?: string
}

export type TmsVehicleDocument = {
  id: string
  organisationId: string
  vehicleId: string
  docType: TmsVehicleDocType
  title: string
  documentNumber: string
  issuedOn: string | null
  expiresOn: string | null
  fileId: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsVehicleDocumentPayload = {
  docType: TmsVehicleDocType
  title?: string
  documentNumber?: string
  issuedOn?: string | null
  expiresOn?: string | null
  fileId?: string | null
  notes?: string
}

export type TmsVehicleAssignment = {
  tripId: string
  tripNumber: string
  title: string
  status: TmsTripStatus
  driverId: string | null
  scheduledDeparture: string | null
  scheduledArrival: string | null
  actualDeparture: string | null
  actualArrival: string | null
  plannedDistanceKm: number | null
  createdAt: string
}

export type TmsLicenseClass = 'A' | 'B' | 'BE' | 'C' | 'CE' | 'D' | 'DE' | 'OTHER'
export type TmsDriverOpsStatus =
  | 'AVAILABLE'
  | 'ON_TRIP'
  | 'OFF_DUTY'
  | 'SUSPENDED'
  | 'OUT_OF_SERVICE'

export type TmsDriverDocType =
  | 'LICENSE'
  | 'MEDICAL_CERT'
  | 'ADR'
  | 'WORK_PERMIT'
  | 'ID_CARD'
  | 'OTHER'

export type TmsDriverShiftType = 'PLANNED' | 'ON_CALL' | 'OFF' | 'TRAINING'

export type TmsDriver = {
  id: string
  organisationId: string
  code: string
  employeeId: string
  employeeNumber: string | null
  fullName: string
  email: string
  phone: string
  userId: string | null
  licenseNo: string
  licenseClass: TmsLicenseClass
  licenseExpiry: string | null
  medicalExpiry: string | null
  homeLocationId: string | null
  maxDailyHours: number | null
  maxWeeklyHours: number | null
  restHoursMin: number | null
  operationalStatus: TmsDriverOpsStatus
  active: boolean
  availableForAssignment: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsDriverPayload = {
  organisationId?: string
  code?: string
  employeeId: string
  licenseNo?: string
  licenseClass?: TmsLicenseClass
  licenseExpiry?: string | null
  medicalExpiry?: string | null
  homeLocationId?: string | null
  maxDailyHours?: number | null
  maxWeeklyHours?: number | null
  restHoursMin?: number | null
  operationalStatus?: TmsDriverOpsStatus
  active?: boolean
  notes?: string
}

export type TmsDriverDocument = {
  id: string
  organisationId: string
  driverId: string
  docType: TmsDriverDocType
  title: string
  documentNumber: string
  issuedOn: string | null
  expiresOn: string | null
  fileId: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsDriverDocumentPayload = {
  docType: TmsDriverDocType
  title?: string
  documentNumber?: string
  issuedOn?: string | null
  expiresOn?: string | null
  fileId?: string | null
  notes?: string
}

export type TmsDriverShift = {
  id: string
  organisationId: string
  driverId: string
  shiftType: TmsDriverShiftType
  startsAt: string
  endsAt: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsDriverShiftPayload = {
  startsAt: string
  endsAt: string
  shiftType?: TmsDriverShiftType
  notes?: string
}

export type TmsDriverAssignment = {
  tripId: string
  tripNumber: string
  title: string
  status: TmsTripStatus
  vehicleId: string | null
  scheduledDeparture: string | null
  scheduledArrival: string | null
  actualDeparture: string | null
  actualArrival: string | null
  plannedDistanceKm: number | null
  createdAt: string
}

export type TmsDriverPerformance = {
  driverId: string
  tripsTotal: number
  tripsCompleted: number
  tripsCancelled: number
  tripsActive: number
  totalDistanceKm: number
  onTimeCompletions: number
  lateCompletions: number
}

export type TmsTransportRequest = {
  id: string
  organisationId: string
  number: string
  priority: TmsPriority
  status: TmsRequestStatus
  title: string
  notes: string | null
  reference: string | null
  logisticsRequestId: string | null
  originLocationId: string | null
  destLocationId: string | null
  modeId: string | null
  serviceType: TmsServiceType
  cargoDescription: string
  estimatedWeightKg: number
  estimatedVolumeM3: number
  estimatedPackages: number
  palletCount: number
  hazmat: boolean
  temperatureControlled: boolean
  customerName: string
  contactName: string
  contactPhone: string
  requestedAt: string | null
  scheduledAt: string | null
  dueAt: string | null
  createdAt: string
  updatedAt: string
}

export type TmsRequestPayload = {
  organisationId?: string
  priority?: TmsPriority
  title?: string
  notes?: string
  reference?: string
  logisticsRequestId?: string
  originLocationId?: string | null
  destLocationId?: string | null
  modeId?: string | null
  serviceType?: TmsServiceType
  cargoDescription?: string
  estimatedWeightKg?: number
  estimatedVolumeM3?: number
  estimatedPackages?: number
  palletCount?: number
  hazmat?: boolean
  temperatureControlled?: boolean
  customerName?: string
  contactName?: string
  contactPhone?: string
  requestedAt?: string | null
  scheduledAt?: string | null
  dueAt?: string | null
}

export type TmsShipment = {
  id: string
  organisationId: string
  number: string
  requestId: string | null
  groupId: string | null
  status: TmsShipmentStatus
  title: string
  notes: string | null
  originLocationId: string
  destLocationId: string
  weightKg: number | null
  volumeM3: number | null
  packageCount: number
  modeId: string | null
  serviceType: TmsServiceType
  cargoDescription: string
  palletCount: number
  hazmat: boolean
  temperatureMinC: number | null
  temperatureMaxC: number | null
  customerReference: string
  specialInstructions: string
  pickupWindowStart: string | null
  pickupWindowEnd: string | null
  deliveryWindowStart: string | null
  deliveryWindowEnd: string | null
  declaredValue: number
  deliveredAt: string | null
  failedAt: string | null
  failReason: string | null
  createdAt: string
  updatedAt: string
}

export type TmsShipmentPayload = {
  organisationId?: string
  requestId?: string | null
  title?: string
  notes?: string
  originLocationId: string
  destLocationId: string
  weightKg?: number | null
  volumeM3?: number | null
  packageCount?: number
  modeId?: string | null
  serviceType?: TmsServiceType
  cargoDescription?: string
  palletCount?: number
  hazmat?: boolean
  temperatureMinC?: number | null
  temperatureMaxC?: number | null
  customerReference?: string
  specialInstructions?: string
  pickupWindowStart?: string | null
  pickupWindowEnd?: string | null
  deliveryWindowStart?: string | null
  deliveryWindowEnd?: string | null
  declaredValue?: number
}

export type TmsShipmentGroup = {
  id: string
  organisationId: string
  code: string
  name: string
  notes: string | null
  shipmentCount: number
  createdAt: string
  updatedAt: string
}

export type TmsTripStop = {
  id: string
  tripId: string
  seqNo: number
  locationId: string
  stopType: TmsStopType
  status: TmsStopStatus
  plannedArrival: string | null
  actualArrival: string | null
  plannedDeparture: string | null
  actualDeparture: string | null
  notes: string | null
}

export type TmsTrip = {
  id: string
  organisationId: string
  number: string
  status: TmsTripStatus
  title: string
  notes: string | null
  priority: TmsPriority
  serviceType: TmsServiceType
  externalReference: string
  modeId: string
  vehicleId: string | null
  driverId: string | null
  originLocationId: string | null
  destLocationId: string | null
  scheduledDeparture: string | null
  scheduledArrival: string | null
  actualDeparture: string | null
  actualArrival: string | null
  plannedLoadingAt: string | null
  plannedUnloadAt: string | null
  distanceKm: number | null
  etaMinutes: number | null
  odometerStartKm: number | null
  odometerEndKm: number | null
  actualDistanceKm: number | null
  totalWeightKg: number
  totalVolumeM3: number
  estimatedCost: number
  co2KgEstimated: number
  cancelReason: string | null
  cancelledAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  stops: TmsTripStop[]
  shipmentIds: string[]
}

export type TmsTripPayload = {
  title?: string
  notes?: string
  priority?: TmsPriority
  serviceType?: TmsServiceType
  externalReference?: string
  modeId: string
  originLocationId: string
  destLocationId: string
  scheduledDeparture?: string
  scheduledArrival?: string
  plannedLoadingAt?: string
  plannedUnloadAt?: string
  odometerStartKm?: number | null
  odometerEndKm?: number | null
  actualDistanceKm?: number | null
  stops?: {
    locationId: string
    stopType?: TmsStopType
    plannedArrival?: string
    plannedDeparture?: string
    notes?: string
  }[]
}

export type TmsTimelineEvent = {
  id: string
  tripId: string
  eventType: string
  message: string
  actorUserId: string | null
  metadataJson: string | null
  createdAt: string
}

export type TmsTripDetail = TmsTrip & {
  timeline: TmsTimelineEvent[]
}

export type TmsIncident = {
  id: string
  organisationId: string
  number: string
  tripId: string | null
  tripNumber: string | null
  shipmentId: string | null
  shipmentNumber: string | null
  category: TmsIncidentCategory
  severity: TmsIncidentSeverity
  status: TmsIncidentStatus
  title: string
  description: string | null
  locationNote: string | null
  reportedByUserId: string | null
  assigneeEmployeeId: string | null
  escalatedAt: string | null
  escalateReason: string | null
  resolvedAt: string | null
  resolutionNotes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsIncidentPayload = {
  organisationId: string
  tripId?: string
  shipmentId?: string
  category?: TmsIncidentCategory
  severity?: TmsIncidentSeverity
  title: string
  description?: string
  locationNote?: string
  assigneeEmployeeId?: string
}

export type TmsHistoryEvent = {
  eventId: string
  tripId: string
  tripNumber: string
  tripTitle: string
  tripStatus: TmsTripStatus
  organisationId: string
  eventType: string
  message: string
  actorUserId: string | null
  createdAt: string
}

export type TmsDashboard = {
  organisationId: string
  draftRequests: number
  submittedRequests: number
  approvedRequests: number
  inProgressRequests: number
  readyShipments: number
  assignedShipments: number
  inTransitShipments: number
  plannedTrips: number
  activeTrips: number
  openIncidents: number
}

export const tmsModesApi = {
  list(opts: { organisationId?: string; activeOnly?: boolean; q?: string } = {}) {
    return apiClient
      .get<TmsMode[]>('/tms/modes', {
        params: {
          organisationId: opts.organisationId || undefined,
          activeOnly: opts.activeOnly || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsMode>(`/tms/modes/${id}`).then((r) => r.data)
  },
  create(payload: TmsModePayload & { organisationId: string }) {
    return apiClient.post<TmsMode>('/tms/modes', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsModePayload>) {
    return apiClient.put<TmsMode>(`/tms/modes/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/modes/${id}`).then(() => undefined)
  },
}

export const tmsLocationsApi = {
  list(opts: {
    organisationId: string
    activeOnly?: boolean
    locationType?: TmsLocationType
    q?: string
  }) {
    return apiClient
      .get<TmsLocation[]>('/tms/locations', {
        params: {
          organisationId: opts.organisationId,
          activeOnly: opts.activeOnly || undefined,
          locationType: opts.locationType || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsLocation>(`/tms/locations/${id}`).then((r) => r.data)
  },
  create(payload: {
    organisationId: string
    code?: string
    name: string
    locationType?: TmsLocationType
    address?: string
    city?: string
    country?: string
    latitude?: number | null
    longitude?: number | null
    warehouseId?: string
    active?: boolean
    notes?: string
  }) {
    return apiClient.post<TmsLocation>('/tms/locations', payload).then((r) => r.data)
  },
  update(
    id: string,
    payload: Partial<{
      code: string
      name: string
      locationType: TmsLocationType
      address: string
      city: string
      country: string
      latitude: number | null
      longitude: number | null
      warehouseId: string
      active: boolean
      notes: string
    }>,
  ) {
    return apiClient.put<TmsLocation>(`/tms/locations/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/locations/${id}`).then(() => undefined)
  },
  importWarehouses(organisationId: string) {
    return apiClient
      .post<TmsLocation[]>('/tms/locations/import-warehouses', { organisationId })
      .then((r) => r.data)
  },
}

export const tmsVehiclesApi = {
  list(opts: {
    organisationId: string
    activeOnly?: boolean
    modeId?: string
    q?: string
  }) {
    return apiClient
      .get<TmsVehicle[]>('/tms/vehicles', {
        params: {
          organisationId: opts.organisationId,
          activeOnly: opts.activeOnly || undefined,
          modeId: opts.modeId || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsVehicle>(`/tms/vehicles/${id}`).then((r) => r.data)
  },
  create(payload: TmsVehiclePayload & { organisationId: string }) {
    return apiClient.post<TmsVehicle>('/tms/vehicles', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsVehiclePayload>) {
    return apiClient.put<TmsVehicle>(`/tms/vehicles/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/vehicles/${id}`).then(() => undefined)
  },
  listDocuments(vehicleId: string) {
    return apiClient
      .get<TmsVehicleDocument[]>(`/tms/vehicles/${vehicleId}/documents`)
      .then((r) => r.data)
  },
  createDocument(vehicleId: string, payload: TmsVehicleDocumentPayload) {
    return apiClient
      .post<TmsVehicleDocument>(`/tms/vehicles/${vehicleId}/documents`, payload)
      .then((r) => r.data)
  },
  updateDocument(documentId: string, payload: Partial<TmsVehicleDocumentPayload>) {
    return apiClient
      .put<TmsVehicleDocument>(`/tms/vehicles/documents/${documentId}`, payload)
      .then((r) => r.data)
  },
  removeDocument(documentId: string) {
    return apiClient.delete(`/tms/vehicles/documents/${documentId}`).then(() => undefined)
  },
  listAssignments(vehicleId: string) {
    return apiClient
      .get<TmsVehicleAssignment[]>(`/tms/vehicles/${vehicleId}/assignments`)
      .then((r) => r.data)
  },
}

export type TmsFuelRecord = {
  id: string
  organisationId: string
  vehicleId: string
  driverId: string | null
  fueledAt: string
  quantityL: number
  unitPrice: number
  totalCost: number
  currency: string
  odometerKm: number
  fuelType: TmsFuelType
  stationName: string
  fullTank: boolean
  previousOdometerKm: number | null
  distanceSincePrevKm: number | null
  consumptionLPer100Km: number | null
  expectedLPer100Km: number | null
  abnormal: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsFuelRecordPayload = {
  organisationId?: string
  vehicleId: string
  driverId?: string | null
  fueledAt?: string | null
  quantityL: number
  unitPrice?: number | null
  currency?: string
  odometerKm: number
  fuelType?: TmsFuelType
  stationName?: string
  fullTank?: boolean
  notes?: string
}

export type TmsFuelVehicleReportRow = {
  vehicleId: string
  records: number
  totalQuantityL: number
  totalCost: number
  totalDistanceKm: number
  avgConsumptionLPer100Km: number | null
  abnormalCount: number
}

export type TmsFuelReport = {
  from: string | null
  to: string | null
  records: number
  totalQuantityL: number
  totalCost: number
  abnormalCount: number
  vehicles: TmsFuelVehicleReportRow[]
}

export const tmsFuelApi = {
  list(opts: {
    organisationId: string
    vehicleId?: string
    abnormalOnly?: boolean
    from?: string
    to?: string
  }) {
    return apiClient
      .get<TmsFuelRecord[]>('/tms/fuel/records', {
        params: {
          organisationId: opts.organisationId,
          vehicleId: opts.vehicleId || undefined,
          abnormalOnly: opts.abnormalOnly || undefined,
          from: opts.from || undefined,
          to: opts.to || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsFuelRecord>(`/tms/fuel/records/${id}`).then((r) => r.data)
  },
  create(payload: TmsFuelRecordPayload & { organisationId: string }) {
    return apiClient.post<TmsFuelRecord>('/tms/fuel/records', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsFuelRecordPayload>) {
    return apiClient.put<TmsFuelRecord>(`/tms/fuel/records/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/fuel/records/${id}`).then(() => undefined)
  },
  alerts(opts: { organisationId: string; from?: string; to?: string }) {
    return apiClient
      .get<TmsFuelRecord[]>('/tms/fuel/alerts', {
        params: {
          organisationId: opts.organisationId,
          from: opts.from || undefined,
          to: opts.to || undefined,
        },
      })
      .then((r) => r.data)
  },
  report(opts: { organisationId: string; from?: string; to?: string }) {
    return apiClient
      .get<TmsFuelReport>('/tms/fuel/report', {
        params: {
          organisationId: opts.organisationId,
          from: opts.from || undefined,
          to: opts.to || undefined,
        },
      })
      .then((r) => r.data)
  },
}

export type TmsMaintScheduleType = 'PREVENTIVE' | 'INSPECTION' | 'SERVICE' | 'OTHER'
export type TmsMaintOrderType = 'REQUEST' | 'REPAIR' | 'PREVENTIVE'
export type TmsMaintOrderStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type TmsMaintenanceSchedule = {
  id: string
  organisationId: string
  vehicleId: string
  title: string
  scheduleType: TmsMaintScheduleType
  intervalKm: number | null
  intervalDays: number | null
  lastDoneAt: string | null
  lastDoneOdometerKm: number | null
  nextDueAt: string | null
  nextDueOdometerKm: number | null
  active: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsMaintenanceOrder = {
  id: string
  organisationId: string
  number: string
  vehicleId: string
  scheduleId: string | null
  requestedByDriverId: string | null
  orderType: TmsMaintOrderType
  status: TmsMaintOrderStatus
  priority: TmsPriority
  title: string
  description: string
  immobilizeVehicle: boolean
  vehicleWasImmobilized: boolean
  laborCost: number
  partsCost: number
  otherCost: number
  totalCost: number
  currency: string
  odometerAtService: number | null
  vendorName: string
  requestedAt: string
  startedAt: string | null
  completedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsMaintenancePart = {
  id: string
  organisationId: string
  orderId: string
  partCode: string
  partName: string
  quantity: number
  unitCost: number
  totalCost: number
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsMaintenanceReminder = {
  scheduleId: string
  vehicleId: string
  title: string
  scheduleType: TmsMaintScheduleType
  nextDueAt: string | null
  nextDueOdometerKm: number | null
  currentOdometerKm: number
  overdue: boolean
}

export const tmsMaintenanceApi = {
  listSchedules(opts: { organisationId: string; vehicleId?: string; activeOnly?: boolean }) {
    return apiClient
      .get<TmsMaintenanceSchedule[]>('/tms/maintenance/schedules', {
        params: {
          organisationId: opts.organisationId,
          vehicleId: opts.vehicleId || undefined,
          activeOnly: opts.activeOnly || undefined,
        },
      })
      .then((r) => r.data)
  },
  createSchedule(payload: {
    organisationId: string
    vehicleId: string
    title: string
    scheduleType?: TmsMaintScheduleType
    intervalKm?: number | null
    intervalDays?: number | null
    lastDoneAt?: string | null
    lastDoneOdometerKm?: number | null
    notes?: string
    active?: boolean
  }) {
    return apiClient
      .post<TmsMaintenanceSchedule>('/tms/maintenance/schedules', payload)
      .then((r) => r.data)
  },
  removeSchedule(id: string) {
    return apiClient.delete(`/tms/maintenance/schedules/${id}`).then(() => undefined)
  },
  reminders(opts: { organisationId: string; withinDays?: number }) {
    return apiClient
      .get<TmsMaintenanceReminder[]>('/tms/maintenance/reminders', {
        params: {
          organisationId: opts.organisationId,
          withinDays: opts.withinDays ?? 14,
        },
      })
      .then((r) => r.data)
  },
  listOrders(opts: {
    organisationId: string
    vehicleId?: string
    status?: TmsMaintOrderStatus
    q?: string
  }) {
    return apiClient
      .get<TmsMaintenanceOrder[]>('/tms/maintenance/orders', {
        params: {
          organisationId: opts.organisationId,
          vehicleId: opts.vehicleId || undefined,
          status: opts.status || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  getOrder(id: string) {
    return apiClient.get<TmsMaintenanceOrder>(`/tms/maintenance/orders/${id}`).then((r) => r.data)
  },
  createOrder(payload: {
    organisationId: string
    vehicleId: string
    scheduleId?: string | null
    requestedByDriverId?: string | null
    orderType?: TmsMaintOrderType
    priority?: TmsPriority
    title: string
    description?: string
    immobilizeVehicle?: boolean
    laborCost?: number
    otherCost?: number
    currency?: string
    odometerAtService?: number | null
    vendorName?: string
    notes?: string
  }) {
    return apiClient.post<TmsMaintenanceOrder>('/tms/maintenance/orders', payload).then((r) => r.data)
  },
  updateOrder(
    id: string,
    payload: Partial<{
      orderType: TmsMaintOrderType
      priority: TmsPriority
      title: string
      description: string
      immobilizeVehicle: boolean
      laborCost: number
      otherCost: number
      currency: string
      odometerAtService: number | null
      vendorName: string
      notes: string
    }>,
  ) {
    return apiClient.put<TmsMaintenanceOrder>(`/tms/maintenance/orders/${id}`, payload).then((r) => r.data)
  },
  advanceOrder(id: string, status: TmsMaintOrderStatus) {
    return apiClient
      .post<TmsMaintenanceOrder>(`/tms/maintenance/orders/${id}/advance`, { status })
      .then((r) => r.data)
  },
  removeOrder(id: string) {
    return apiClient.delete(`/tms/maintenance/orders/${id}`).then(() => undefined)
  },
  listParts(orderId: string) {
    return apiClient
      .get<TmsMaintenancePart[]>(`/tms/maintenance/orders/${orderId}/parts`)
      .then((r) => r.data)
  },
  addPart(
    orderId: string,
    payload: { partName: string; partCode?: string; quantity?: number; unitCost?: number; notes?: string },
  ) {
    return apiClient
      .post<TmsMaintenancePart>(`/tms/maintenance/orders/${orderId}/parts`, payload)
      .then((r) => r.data)
  },
  removePart(partId: string) {
    return apiClient.delete(`/tms/maintenance/parts/${partId}`).then(() => undefined)
  },
}

export type TmsLoadingPlanStatus =
  | 'DRAFT'
  | 'READY'
  | 'IN_PROGRESS'
  | 'VALIDATED'
  | 'AUTHORIZED'
  | 'DEPARTED'
  | 'CANCELLED'

export type TmsLoadingLineStatus =
  | 'PENDING'
  | 'PREPARED'
  | 'LOADING'
  | 'LOADED'
  | 'MISSING'
  | 'DISCREPANCY'

export type TmsLoadingScanResult = 'OK' | 'UNKNOWN' | 'OVER' | 'SHORT' | 'WRONG'
export type TmsLoadingDiscrepancyType = 'SHORT' | 'OVER' | 'DAMAGED' | 'WRONG' | 'MISSING'
export type TmsLoadingDiscrepancyStatus = 'OPEN' | 'RESOLVED' | 'WAIVED'
export type TmsReturnGoodsStatus = 'REPORTED' | 'IN_TRANSIT' | 'RECEIVED' | 'CLOSED'

export type TmsLoadingPlan = {
  id: string
  organisationId: string
  number: string
  tripId: string
  vehicleId: string | null
  status: TmsLoadingPlanStatus
  priority: TmsPriority
  zoneCode: string
  zoneName: string
  assignedToUserId: string | null
  assignedToName: string
  plannedStartAt: string | null
  plannedEndAt: string | null
  startedAt: string | null
  validatedAt: string | null
  validatedBy: string | null
  authorizedAt: string | null
  authorizedBy: string | null
  departedAt: string | null
  arrivedAt: string | null
  unloadedAt: string | null
  plannedWeightKg: number
  plannedVolumeM3: number
  plannedPackages: number
  plannedPallets: number
  loadedWeightKg: number
  loadedVolumeM3: number
  loadedPackages: number
  loadedPallets: number
  vehicleMaxWeightKg: number | null
  vehicleMaxVolumeM3: number | null
  vehicleMaxPallets: number | null
  capacityOk: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsLoadingLine = {
  id: string
  organisationId: string
  planId: string
  shipmentId: string
  shipmentNumber: string
  barcode: string
  loadSequence: number
  loadPriority: TmsPriority
  lineStatus: TmsLoadingLineStatus
  plannedPackages: number
  plannedPallets: number
  plannedWeightKg: number
  plannedVolumeM3: number
  loadedPackages: number
  loadedPallets: number
  loadedWeightKg: number
  loadedVolumeM3: number
  confirmedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type TmsLoadingScan = {
  id: string
  organisationId: string
  planId: string
  lineId: string | null
  barcode: string
  scannedQty: number
  result: TmsLoadingScanResult
  scannedBy: string | null
  scannedAt: string
  notes: string
  createdAt: string
}

export type TmsLoadingDiscrepancy = {
  id: string
  organisationId: string
  planId: string
  lineId: string | null
  discrepancyType: TmsLoadingDiscrepancyType
  status: TmsLoadingDiscrepancyStatus
  expectedQty: number
  actualQty: number
  description: string
  resolutionNotes: string
  resolvedAt: string | null
  resolvedBy: string | null
  createdAt: string
  updatedAt: string
}

export type TmsUnloadConfirmation = {
  id: string
  organisationId: string
  tripId: string
  planId: string | null
  shipmentId: string | null
  unloadedPackages: number
  unloadedPallets: number
  confirmedBy: string | null
  confirmedAt: string
  notes: string
  createdAt: string
}

export type TmsReturnGoods = {
  id: string
  organisationId: string
  number: string
  tripId: string | null
  planId: string | null
  shipmentId: string | null
  reason: string
  quantity: number
  status: TmsReturnGoodsStatus
  notes: string
  reportedBy: string | null
  reportedAt: string
  receivedAt: string | null
  closedAt: string | null
  createdAt: string
  updatedAt: string
}

export const tmsLoadingApi = {
  listPlans(opts: {
    organisationId: string
    tripId?: string
    vehicleId?: string
    status?: TmsLoadingPlanStatus
    q?: string
  }) {
    return apiClient
      .get<TmsLoadingPlan[]>('/tms/loading/plans', {
        params: {
          organisationId: opts.organisationId,
          tripId: opts.tripId || undefined,
          vehicleId: opts.vehicleId || undefined,
          status: opts.status || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  getPlan(id: string) {
    return apiClient.get<TmsLoadingPlan>(`/tms/loading/plans/${id}`).then((r) => r.data)
  },
  createPlan(payload: {
    organisationId: string
    tripId: string
    priority?: TmsPriority
    zoneCode?: string
    zoneName?: string
    assignedToUserId?: string | null
    assignedToName?: string
    plannedStartAt?: string | null
    plannedEndAt?: string | null
    notes?: string
  }) {
    return apiClient.post<TmsLoadingPlan>('/tms/loading/plans', payload).then((r) => r.data)
  },
  updatePlan(
    id: string,
    payload: Partial<{
      priority: TmsPriority
      zoneCode: string
      zoneName: string
      assignedToUserId: string | null
      assignedToName: string
      plannedStartAt: string | null
      plannedEndAt: string | null
      notes: string
    }>,
  ) {
    return apiClient.put<TmsLoadingPlan>(`/tms/loading/plans/${id}`, payload).then((r) => r.data)
  },
  start(id: string) {
    return apiClient.post<TmsLoadingPlan>(`/tms/loading/plans/${id}/start`).then((r) => r.data)
  },
  validate(id: string, allowShortages = false) {
    return apiClient
      .post<TmsLoadingPlan>(`/tms/loading/plans/${id}/validate`, { allowShortages })
      .then((r) => r.data)
  },
  authorize(id: string) {
    return apiClient.post<TmsLoadingPlan>(`/tms/loading/plans/${id}/authorize`).then((r) => r.data)
  },
  depart(id: string) {
    return apiClient.post<TmsLoadingPlan>(`/tms/loading/plans/${id}/depart`).then((r) => r.data)
  },
  arrive(id: string) {
    return apiClient.post<TmsLoadingPlan>(`/tms/loading/plans/${id}/arrive`).then((r) => r.data)
  },
  unload(
    id: string,
    payload?: {
      shipmentId?: string | null
      unloadedPackages?: number
      unloadedPallets?: number
      notes?: string
    },
  ) {
    return apiClient
      .post<TmsUnloadConfirmation>(`/tms/loading/plans/${id}/unload`, payload || {})
      .then((r) => r.data)
  },
  cancel(id: string) {
    return apiClient.delete(`/tms/loading/plans/${id}`).then(() => undefined)
  },
  listLines(planId: string) {
    return apiClient
      .get<TmsLoadingLine[]>(`/tms/loading/plans/${planId}/lines`)
      .then((r) => r.data)
  },
  addLine(
    planId: string,
    payload: { shipmentId: string; loadSequence?: number; loadPriority?: TmsPriority },
  ) {
    return apiClient
      .post<TmsLoadingLine>(`/tms/loading/plans/${planId}/lines`, payload)
      .then((r) => r.data)
  },
  removeLine(lineId: string) {
    return apiClient.delete(`/tms/loading/lines/${lineId}`).then(() => undefined)
  },
  confirmLine(planId: string, lineId: string) {
    return apiClient
      .post<TmsLoadingLine>(`/tms/loading/plans/${planId}/lines/${lineId}/confirm`)
      .then((r) => r.data)
  },
  updateLine(
    lineId: string,
    payload: Partial<{
      loadSequence: number
      loadPriority: TmsPriority
      lineStatus: TmsLoadingLineStatus
      loadedPackages: number
      loadedPallets: number
      loadedWeightKg: number
      loadedVolumeM3: number
      notes: string
    }>,
  ) {
    return apiClient.put<TmsLoadingLine>(`/tms/loading/lines/${lineId}`, payload).then((r) => r.data)
  },
  reorderLines(planId: string, lineIds: string[]) {
    return apiClient
      .post<TmsLoadingLine[]>(`/tms/loading/plans/${planId}/lines/reorder`, { lineIds })
      .then((r) => r.data)
  },
  listUnloads(tripId: string) {
    return apiClient
      .get<TmsUnloadConfirmation[]>('/tms/loading/unloads', { params: { tripId } })
      .then((r) => r.data)
  },
  listScans(planId: string) {
    return apiClient
      .get<TmsLoadingScan[]>(`/tms/loading/plans/${planId}/scans`)
      .then((r) => r.data)
  },
  scan(planId: string, barcode: string, quantity?: number) {
    return apiClient
      .post<TmsLoadingScan>(`/tms/loading/plans/${planId}/scan`, { barcode, quantity })
      .then((r) => r.data)
  },
  listDiscrepancies(planId: string) {
    return apiClient
      .get<TmsLoadingDiscrepancy[]>(`/tms/loading/plans/${planId}/discrepancies`)
      .then((r) => r.data)
  },
  createDiscrepancy(
    planId: string,
    payload: {
      lineId?: string | null
      discrepancyType: TmsLoadingDiscrepancyType
      expectedQty?: number
      actualQty?: number
      description?: string
    },
  ) {
    return apiClient
      .post<TmsLoadingDiscrepancy>(`/tms/loading/plans/${planId}/discrepancies`, payload)
      .then((r) => r.data)
  },
  resolveDiscrepancy(
    discId: string,
    status: TmsLoadingDiscrepancyStatus,
    resolutionNotes?: string,
  ) {
    return apiClient
      .post<TmsLoadingDiscrepancy>(`/tms/loading/discrepancies/${discId}/resolve`, {
        status,
        resolutionNotes,
      })
      .then((r) => r.data)
  },
  listReturns(opts: { organisationId: string; tripId?: string; status?: TmsReturnGoodsStatus }) {
    return apiClient
      .get<TmsReturnGoods[]>('/tms/loading/returns', {
        params: {
          organisationId: opts.organisationId,
          tripId: opts.tripId || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  createReturn(payload: {
    organisationId: string
    tripId?: string | null
    planId?: string | null
    shipmentId?: string | null
    reason?: string
    quantity?: number
    notes?: string
  }) {
    return apiClient.post<TmsReturnGoods>('/tms/loading/returns', payload).then((r) => r.data)
  },
  advanceReturn(id: string, status: TmsReturnGoodsStatus) {
    return apiClient
      .post<TmsReturnGoods>(`/tms/loading/returns/${id}/advance`, { status })
      .then((r) => r.data)
  },
}

export type TmsFixQuality = 'PRECISE' | 'APPROXIMATE' | 'UNRELIABLE' | 'UNKNOWN'
export type TmsTrackingStatus = 'LIVE' | 'INTERRUPTED' | 'OUTDATED' | 'OFFLINE'

export type TmsLiveVehicle = {
  id: string
  code: string
  plateNumber: string
  name: string
  gpsProvider: TmsGpsProvider
  gpsDeviceId: string
  gpsEnabled: boolean
  hasFix: boolean
  latitude: number | null
  longitude: number | null
  lastSeenAt: string | null
  speedKmh: number | null
  headingDeg: number | null
  accuracyM: number | null
  fixQuality: TmsFixQuality
  trackingStatus: TmsTrackingStatus
  operationalStatus: TmsVehicleOpsStatus
  activeTripId: string | null
  tripNumber: string | null
  tripStatus: TmsTripStatus | null
  driverId: string | null
  driverCode: string | null
  originCity: string | null
  destCity: string | null
  etaMinutes: number | null
  delayed: boolean
}

export type TmsVehiclePosition = {
  id: string
  organisationId: string
  vehicleId: string
  tripId: string | null
  recordedAt: string
  latitude: number
  longitude: number
  speedKmh: number | null
  headingDeg: number | null
  accuracyM: number | null
  source: 'PROVIDER' | 'MANUAL' | 'MOBILE'
  createdAt: string
}

export type TmsGeoPoint = { lat: number; lng: number; at: string | null }

export type TmsTripStopTrack = {
  id: string
  seqNo: number
  stopType: string
  status: string
  locationId: string
  locationCode: string | null
  locationName: string | null
  city: string | null
  lat: number | null
  lng: number | null
  plannedArrival: string | null
  actualArrival: string | null
  plannedDeparture: string | null
  actualDeparture: string | null
}

export type TmsTripTrack = {
  tripId: string
  number: string
  status: TmsTripStatus
  vehicleId: string | null
  vehicleCode: string | null
  plateNumber: string | null
  driverId: string | null
  driverCode: string | null
  scheduledDeparture: string | null
  actualDeparture: string | null
  scheduledArrival: string | null
  actualArrival: string | null
  etaMinutes: number | null
  etaAt: string | null
  delayed: boolean
  plannedDistanceKm: number | null
  actualDistanceKm: number | null
  plannedFromRoadNetwork: boolean
  origin: TmsGeoPoint | null
  destination: TmsGeoPoint | null
  plannedRoute: TmsGeoPoint[]
  stops: TmsTripStopTrack[]
  positions: TmsVehiclePosition[]
}

export type TmsShipmentTrack = {
  id: string
  number: string
  customerReference: string
  status: TmsShipmentStatus
  title: string
  originCity: string
  destCity: string
  origin: TmsGeoPoint | null
  destination: TmsGeoPoint | null
  tripId: string | null
  tripNumber: string | null
  tripStatus: TmsTripStatus | null
  vehicleId: string | null
  vehicleCode: string | null
  plateNumber: string | null
  gpsEnabled: boolean
  driverId: string | null
  driverCode: string | null
  scheduledDeparture: string | null
  actualDeparture: string | null
  scheduledArrival: string | null
  actualArrival: string | null
  etaMinutes: number | null
  delayed: boolean
  lastPosition: TmsGeoPoint | null
  plannedFromRoadNetwork: boolean
  plannedRoute: TmsGeoPoint[]
  positions: TmsVehiclePosition[]
  events: { id: string; eventType: string; message: string; createdAt: string }[]
}

export type TmsGeofence = {
  id: string
  organisationId: string
  name: string
  locationId: string | null
  centerLat: number
  centerLng: number
  radiusM: number
  triggerOn: TmsGeofenceTrigger
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type TmsTrackingAlert = {
  id: string
  organisationId: string
  alertType: TmsTrackingAlertType
  severity: string
  tripId: string | null
  shipmentId: string | null
  vehicleId: string | null
  geofenceId: string | null
  title: string
  message: string
  acknowledged: boolean
  acknowledgedAt: string | null
  createdAt: string
}

export type TmsPublicTrack = {
  shipmentNumber: string
  reference: string
  status: string
  originCity: string
  destCity: string
  scheduledDeparture: string | null
  actualDeparture: string | null
  scheduledArrival: string | null
  actualArrival: string | null
  etaMinutes: number | null
  delayed: boolean
  lastPosition: TmsGeoPoint | null
  events: { type: string; message: string; at: string }[]
}

export type TmsIssuedPublicToken = {
  id: string
  token: string
  tokenPrefix: string
  expiresAt: string | null
  shipmentId: string
  publicPath: string
}

export type TmsDriverLiveSession = {
  driverId: string
  driverCode: string
  tripId: string | null
  tripNumber: string | null
  tripStatus: TmsTripStatus | null
  vehicleId: string | null
  vehicleCode: string | null
  plateNumber: string | null
  originCity: string | null
  destCity: string | null
  origin: TmsGeoPoint | null
  destination: TmsGeoPoint | null
  targetLabel: string | null
  targetKind: string | null
  target: TmsGeoPoint | null
  targetAddress: string | null
  sharingActive: boolean
  lastPosition: TmsGeoPoint | null
}

export const tmsTrackingApi = {
  liveVehicles(organisationId: string) {
    return apiClient
      .get<TmsLiveVehicle[]>('/tms/tracking/vehicles/live', { params: { organisationId } })
      .then((r) => r.data)
  },
  driverSession(driverId?: string | null) {
    return apiClient
      .get<TmsDriverLiveSession>('/tms/tracking/driver/session', {
        params: { driverId: driverId || undefined },
      })
      .then((r) => r.data)
  },
  driverLive(payload: {
    driverId?: string | null
    latitude: number
    longitude: number
    speedKmh?: number | null
    headingDeg?: number | null
    accuracyM?: number | null
    recordedAt?: string
  }) {
    return apiClient
      .post<TmsVehiclePosition>('/tms/tracking/driver/live', payload)
      .then((r) => r.data)
  },
  startDriverShare(driverId: string) {
    return apiClient
      .post('/tms/tracking/driver/share/start', { driverId })
      .then((r) => r.data)
  },
  stopDriverShare(driverId: string) {
    return apiClient
      .post('/tms/tracking/driver/share/stop', { driverId })
      .then((r) => r.data)
  },
  positions(vehicleId: string, from?: string) {
    return apiClient
      .get<TmsVehiclePosition[]>(`/tms/tracking/vehicles/${vehicleId}/positions`, {
        params: { from: from || undefined },
      })
      .then((r) => r.data)
  },
  tripTrack(tripId: string) {
    return apiClient.get<TmsTripTrack>(`/tms/tracking/trips/${tripId}`).then((r) => r.data)
  },
  ingest(payload: {
    organisationId?: string
    vehicleId?: string
    deviceId?: string
    latitude: number
    longitude: number
    speedKmh?: number
    headingDeg?: number
    accuracyM?: number
    recordedAt?: string
    source?: 'PROVIDER' | 'MANUAL' | 'MOBILE'
    tripId?: string
    rawPayload?: string
  }) {
    return apiClient
      .post<TmsVehiclePosition>('/tms/tracking/ingest', payload)
      .then((r) => r.data)
  },
  listGeofences(organisationId: string) {
    return apiClient
      .get<TmsGeofence[]>('/tms/tracking/geofences', { params: { organisationId } })
      .then((r) => r.data)
  },
  createGeofence(payload: {
    organisationId: string
    name: string
    locationId?: string | null
    centerLat?: number | null
    centerLng?: number | null
    radiusM?: number
    triggerOn?: TmsGeofenceTrigger
    notes?: string
  }) {
    return apiClient.post<TmsGeofence>('/tms/tracking/geofences', payload).then((r) => r.data)
  },
  removeGeofence(id: string) {
    return apiClient.delete(`/tms/tracking/geofences/${id}`).then(() => undefined)
  },
  listAlerts(organisationId: string, openOnly = false) {
    return apiClient
      .get<TmsTrackingAlert[]>('/tms/tracking/alerts', {
        params: { organisationId, openOnly },
      })
      .then((r) => r.data)
  },
  ackAlert(id: string) {
    return apiClient
      .post<TmsTrackingAlert>(`/tms/tracking/alerts/${id}/ack`)
      .then((r) => r.data)
  },
  lookup(organisationId: string, q: string) {
    return apiClient
      .get<TmsShipment[]>('/tms/tracking/lookup', { params: { organisationId, q } })
      .then((r) => r.data)
  },
  shipmentTimeline(id: string) {
    return apiClient
      .get<TmsShipmentTrack>(`/tms/tracking/shipments/${id}/timeline`)
      .then((r) => r.data)
  },
  issuePublicToken(shipmentId: string, expiresAt?: string | null) {
    return apiClient
      .post<TmsIssuedPublicToken>(`/tms/tracking/shipments/${shipmentId}/public-token`, {
        expiresAt: expiresAt || undefined,
      })
      .then((r) => r.data)
  },
  refreshDelays(organisationId: string) {
    return apiClient
      .post<{ created: number }>('/tms/tracking/delays/refresh', null, {
        params: { organisationId },
      })
      .then((r) => r.data)
  },
  publicTrack(token: string) {
    return apiClient.get<TmsPublicTrack>(`/public/track/${token}`).then((r) => r.data)
  },
}

export const tmsDriversApi = {
  list(opts: { organisationId: string; activeOnly?: boolean; q?: string }) {
    return apiClient
      .get<TmsDriver[]>('/tms/drivers', {
        params: {
          organisationId: opts.organisationId,
          activeOnly: opts.activeOnly || undefined,
          q: opts.q || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsDriver>(`/tms/drivers/${id}`).then((r) => r.data)
  },
  create(payload: TmsDriverPayload & { organisationId: string }) {
    return apiClient.post<TmsDriver>('/tms/drivers', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsDriverPayload>) {
    return apiClient.put<TmsDriver>(`/tms/drivers/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/drivers/${id}`).then(() => undefined)
  },
  listDocuments(driverId: string) {
    return apiClient
      .get<TmsDriverDocument[]>(`/tms/drivers/${driverId}/documents`)
      .then((r) => r.data)
  },
  createDocument(driverId: string, payload: TmsDriverDocumentPayload) {
    return apiClient
      .post<TmsDriverDocument>(`/tms/drivers/${driverId}/documents`, payload)
      .then((r) => r.data)
  },
  removeDocument(documentId: string) {
    return apiClient.delete(`/tms/drivers/documents/${documentId}`).then(() => undefined)
  },
  listShifts(driverId: string, opts?: { from?: string; to?: string }) {
    return apiClient
      .get<TmsDriverShift[]>(`/tms/drivers/${driverId}/shifts`, {
        params: { from: opts?.from, to: opts?.to },
      })
      .then((r) => r.data)
  },
  createShift(driverId: string, payload: TmsDriverShiftPayload) {
    return apiClient
      .post<TmsDriverShift>(`/tms/drivers/${driverId}/shifts`, payload)
      .then((r) => r.data)
  },
  removeShift(shiftId: string) {
    return apiClient.delete(`/tms/drivers/shifts/${shiftId}`).then(() => undefined)
  },
  listAssignments(driverId: string) {
    return apiClient
      .get<TmsDriverAssignment[]>(`/tms/drivers/${driverId}/assignments`)
      .then((r) => r.data)
  },
  performance(driverId: string) {
    return apiClient
      .get<TmsDriverPerformance>(`/tms/drivers/${driverId}/performance`)
      .then((r) => r.data)
  },
}

export const tmsRequestsApi = {
  list(opts: {
    organisationId: string
    q?: string
    status?: TmsRequestStatus
    priority?: TmsPriority
  }) {
    return apiClient
      .get<TmsTransportRequest[]>('/tms/requests', {
        params: {
          organisationId: opts.organisationId,
          q: opts.q || undefined,
          status: opts.status || undefined,
          priority: opts.priority || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsTransportRequest>(`/tms/requests/${id}`).then((r) => r.data)
  },
  create(payload: TmsRequestPayload & { organisationId: string }) {
    return apiClient.post<TmsTransportRequest>('/tms/requests', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsRequestPayload>) {
    return apiClient.put<TmsTransportRequest>(`/tms/requests/${id}`, payload).then((r) => r.data)
  },
  submit(id: string) {
    return apiClient.post<TmsTransportRequest>(`/tms/requests/${id}/submit`).then((r) => r.data)
  },
  approve(id: string) {
    return apiClient.post<TmsTransportRequest>(`/tms/requests/${id}/approve`).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<TmsTransportRequest>(`/tms/requests/${id}/cancel`, reason ? { reason } : undefined)
      .then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/requests/${id}`).then(() => undefined)
  },
}

export const tmsShipmentsApi = {
  list(opts: {
    organisationId: string
    q?: string
    status?: TmsShipmentStatus
    requestId?: string
    groupId?: string
  }) {
    return apiClient
      .get<TmsShipment[]>('/tms/shipments', {
        params: {
          organisationId: opts.organisationId,
          q: opts.q || undefined,
          status: opts.status || undefined,
          requestId: opts.requestId || undefined,
          groupId: opts.groupId || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsShipment>(`/tms/shipments/${id}`).then((r) => r.data)
  },
  create(payload: TmsShipmentPayload & { organisationId: string }) {
    return apiClient.post<TmsShipment>('/tms/shipments', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsShipmentPayload>) {
    return apiClient.put<TmsShipment>(`/tms/shipments/${id}`, payload).then((r) => r.data)
  },
  ready(id: string) {
    return apiClient.post<TmsShipment>(`/tms/shipments/${id}/ready`).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<TmsShipment>(`/tms/shipments/${id}/cancel`, reason ? { reason } : undefined)
      .then((r) => r.data)
  },
  assignGroup(id: string, groupId: string) {
    return apiClient
      .post<TmsShipment>(`/tms/shipments/${id}/group`, { groupId })
      .then((r) => r.data)
  },
  ungroup(id: string) {
    return apiClient.post<TmsShipment>(`/tms/shipments/${id}/ungroup`).then((r) => r.data)
  },
}

export const tmsGroupsApi = {
  list(opts: { organisationId: string; q?: string }) {
    return apiClient
      .get<TmsShipmentGroup[]>('/tms/groups', {
        params: { organisationId: opts.organisationId, q: opts.q || undefined },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsShipmentGroup>(`/tms/groups/${id}`).then((r) => r.data)
  },
  create(payload: { organisationId: string; name: string; notes?: string; code?: string }) {
    return apiClient.post<TmsShipmentGroup>('/tms/groups', payload).then((r) => r.data)
  },
  update(id: string, payload: { name?: string; notes?: string; code?: string }) {
    return apiClient.put<TmsShipmentGroup>(`/tms/groups/${id}`, payload).then((r) => r.data)
  },
  remove(id: string) {
    return apiClient.delete(`/tms/groups/${id}`).then(() => undefined)
  },
}

export const tmsTripsApi = {
  list(opts: { organisationId: string; q?: string; status?: TmsTripStatus }) {
    return apiClient
      .get<TmsTrip[]>('/tms/trips', {
        params: {
          organisationId: opts.organisationId,
          q: opts.q || undefined,
          status: opts.status || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsTrip>(`/tms/trips/${id}`).then((r) => r.data)
  },
  async getDetail(id: string): Promise<TmsTripDetail> {
    const [trip, timeline] = await Promise.all([tmsTripsApi.get(id), tmsTripsApi.timeline(id)])
    return { ...trip, timeline }
  },
  create(payload: TmsTripPayload & { organisationId: string }) {
    return apiClient.post<TmsTrip>('/tms/trips', payload).then((r) => r.data)
  },
  update(id: string, payload: Partial<TmsTripPayload>) {
    return apiClient.put<TmsTrip>(`/tms/trips/${id}`, payload).then((r) => r.data)
  },
  schedule(id: string, scheduledDeparture?: string, scheduledArrival?: string) {
    return apiClient
      .post<TmsTrip>(`/tms/trips/${id}/schedule`, { scheduledDeparture, scheduledArrival })
      .then((r) => r.data)
  },
  assign(id: string, vehicleId: string, driverId: string) {
    return apiClient
      .post<TmsTrip>(`/tms/trips/${id}/assign`, { vehicleId, driverId })
      .then((r) => r.data)
  },
  addShipment(id: string, shipmentId: string) {
    return apiClient
      .post<TmsTrip>(`/tms/trips/${id}/shipments`, { shipmentId })
      .then((r) => r.data)
  },
  removeShipment(id: string, shipmentId: string) {
    return apiClient.delete(`/tms/trips/${id}/shipments/${shipmentId}`).then(() => undefined)
  },
  advance(id: string, status: TmsTripStatus) {
    return apiClient.post<TmsTrip>(`/tms/trips/${id}/advance`, { status }).then((r) => r.data)
  },
  cancel(id: string, reason?: string) {
    return apiClient
      .post<TmsTrip>(`/tms/trips/${id}/cancel`, reason ? { reason } : undefined)
      .then((r) => r.data)
  },
  confirmDelivery(tripId: string, shipmentId: string) {
    return apiClient
      .post<TmsShipment>(`/tms/trips/${tripId}/shipments/${shipmentId}/confirm-delivery`)
      .then((r) => r.data)
  },
  failDelivery(tripId: string, shipmentId: string, reason?: string) {
    return apiClient
      .post<TmsShipment>(`/tms/trips/${tripId}/shipments/${shipmentId}/fail-delivery`, {
        reason,
      })
      .then((r) => r.data)
  },
  updateStop(tripId: string, stopId: string, status: TmsStopStatus) {
    return apiClient
      .put<TmsTripStop>(`/tms/trips/${tripId}/stops/${stopId}`, { status })
      .then((r) => r.data)
  },
  timeline(id: string) {
    return apiClient.get<TmsTimelineEvent[]>(`/tms/trips/${id}/timeline`).then((r) => r.data)
  },
  optimizeStops(id: string) {
    return apiClient.post<TmsTrip>(`/tms/trips/${id}/optimize-stops`).then((r) => r.data)
  },
}

export type TmsPlanBoard = {
  scheduled: TmsTrip[]
  unscheduled: TmsTrip[]
}

export type TmsPlanBooking = {
  tripId: string
  tripNumber: string
  title: string
  status: TmsTripStatus
  scheduledDeparture: string | null
  scheduledArrival: string | null
  totalWeightKg: number
  totalVolumeM3: number
  totalPallets: number
}

export type TmsPlanResourceLane = {
  resourceId: string
  resourceType: string
  code: string
  label: string
  operationalStatus: string
  bookings: TmsPlanBooking[]
}

export type TmsPlanResources = {
  vehicles: TmsPlanResourceLane[]
  drivers: TmsPlanResourceLane[]
}

export type TmsCapacityVehicle = {
  vehicleId: string
  code: string
  plateNumber: string
  operationalStatus: string
  maxWeightKg: number
  maxVolumeM3: number
  maxPallets: number
  bookedWeightKg: number
  bookedVolumeM3: number
  bookedPallets: number
  overlappingTrips: number
  weightUtilizationPct: number
  volumeUtilizationPct: number
  palletUtilizationPct: number
}

export type TmsCapacityHorizon = {
  from: string
  to: string
  vehicles: TmsCapacityVehicle[]
}

export type TmsPerformanceDayRow = {
  day: string
  tripsCompleted: number
  tripsCancelled: number
  deliveriesOk: number
  deliveriesFailed: number
  incidents: number
}

export type TmsPerformanceReport = {
  from: string
  to: string
  tripsCompleted: number
  tripsCancelled: number
  tripsActive: number
  tripsScheduled: number
  onTimeArrivalPct: number | null
  deliveryOtifPct: number | null
  avgDistanceKm: number | null
  avgEtaMinutes: number | null
  fleetUtilizationPct: number | null
  openIncidents: number
  escalatedIncidents: number
  criticalIncidents: number
  daily: TmsPerformanceDayRow[]
}

export const tmsPlanApi = {
  board(opts: { organisationId: string; from: string; to: string }) {
    return apiClient
      .get<TmsPlanBoard>('/tms/plan', {
        params: {
          organisationId: opts.organisationId,
          from: opts.from,
          to: opts.to,
        },
      })
      .then((r) => r.data)
  },
  resources(opts: { organisationId: string; from: string; to: string }) {
    return apiClient
      .get<TmsPlanResources>('/tms/plan/resources', {
        params: {
          organisationId: opts.organisationId,
          from: opts.from,
          to: opts.to,
        },
      })
      .then((r) => r.data)
  },
}

export const tmsCapacityApi = {
  horizon(opts: { organisationId: string; from: string; to: string }) {
    return apiClient
      .get<TmsCapacityHorizon>('/tms/capacity', {
        params: {
          organisationId: opts.organisationId,
          from: opts.from,
          to: opts.to,
        },
      })
      .then((r) => r.data)
  },
}

export const tmsReportsApi = {
  performance(opts: { organisationId: string; from: string; to: string }) {
    return apiClient
      .get<TmsPerformanceReport>('/tms/reports/performance', {
        params: {
          organisationId: opts.organisationId,
          from: opts.from,
          to: opts.to,
        },
      })
      .then((r) => r.data)
  },
  async performanceCsv(opts: { organisationId: string; from: string; to: string }) {
    const response = await apiClient.get<Blob>('/tms/reports/performance.csv', {
      params: {
        organisationId: opts.organisationId,
        from: opts.from,
        to: opts.to,
      },
      responseType: 'blob',
    })
    return response.data
  },
}

export const tmsDashboardApi = {
  get(organisationId: string) {
    return apiClient
      .get<TmsDashboard>('/tms/dashboard', { params: { organisationId } })
      .then((r) => r.data)
  },
}

export const tmsHistoryApi = {
  list(opts: {
    organisationId?: string
    from?: string
    to?: string
    eventType?: string
    q?: string
    limit?: number
  } = {}) {
    return apiClient
      .get<TmsHistoryEvent[]>('/tms/history', {
        params: {
          organisationId: opts.organisationId || undefined,
          from: opts.from || undefined,
          to: opts.to || undefined,
          eventType: opts.eventType || undefined,
          q: opts.q || undefined,
          limit: opts.limit ?? 100,
        },
      })
      .then((r) => r.data)
  },
}

export const tmsIncidentsApi = {
  list(opts: {
    organisationId: string
    q?: string
    status?: TmsIncidentStatus
    severity?: TmsIncidentSeverity
    category?: TmsIncidentCategory
    tripId?: string
    shipmentId?: string
  }) {
    return apiClient
      .get<TmsIncident[]>('/tms/incidents', {
        params: {
          organisationId: opts.organisationId,
          q: opts.q || undefined,
          status: opts.status || undefined,
          severity: opts.severity || undefined,
          category: opts.category || undefined,
          tripId: opts.tripId || undefined,
          shipmentId: opts.shipmentId || undefined,
        },
      })
      .then((r) => r.data)
  },
  get(id: string) {
    return apiClient.get<TmsIncident>(`/tms/incidents/${id}`).then((r) => r.data)
  },
  create(payload: TmsIncidentPayload) {
    return apiClient.post<TmsIncident>('/tms/incidents', payload).then((r) => r.data)
  },
  assign(id: string, employeeId: string) {
    return apiClient
      .post<TmsIncident>(`/tms/incidents/${id}/assign`, { employeeId })
      .then((r) => r.data)
  },
  escalate(id: string, reason?: string) {
    return apiClient
      .post<TmsIncident>(`/tms/incidents/${id}/escalate`, reason ? { reason } : undefined)
      .then((r) => r.data)
  },
  resolve(id: string, resolutionNotes?: string) {
    return apiClient
      .post<TmsIncident>(`/tms/incidents/${id}/resolve`, { resolutionNotes })
      .then((r) => r.data)
  },
}