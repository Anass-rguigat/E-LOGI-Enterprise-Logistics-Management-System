export type SpringPage<T> = {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
  first?: boolean
  last?: boolean
}

export type AdminUser = {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  phone: string | null
  timezone?: string | null
  city?: string | null
  region?: string | null
  postalCode?: string | null
  country?: string | null
  bio?: string | null
  status: string
  emailVerified: boolean
  pendingEmail: string | null
  mustChangePassword: boolean
  systemAccount?: boolean
  tokenVersion: number
  authzVersion: number
  employeeId?: string | null
  roles: string[]
  permissions: string[]
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type Employee = {
  id: string
  employeeNumber: string
  firstName: string
  lastName: string
  maidenName: string | null
  email: string
  personalEmail: string | null
  phone: string | null
  mobile: string | null
  dateOfBirth: string | null
  gender: string
  nationalId: string | null
  nationality: string | null
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  region: string | null
  postalCode: string | null
  countryCode: string | null
  hireDate: string | null
  terminationDate: string | null
  contractType: string
  employmentStatus: string
  warehouseId: string
  warehouseCode?: string | null
  warehouseName?: string | null
  departmentId: string
  departmentCode?: string | null
  departmentName?: string | null
  positionId: string
  positionCode?: string | null
  positionName?: string | null
  managerEmployeeId: string | null
  shiftPattern: string
  workSchedule: string | null
  notes: string
  photoFileId: string | null
  photoUrl: string | null
  userId: string | null
  userLinked: boolean
  createdAt: string
  updatedAt: string
}

export type DocumentType = {
  id: string
  code: string
  name: string
  description: string
  required: boolean
  maxSizeBytes: number | null
  allowedContentTypes: string[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export type EmployeeDocument = {
  id: string
  employeeId: string
  employeeNumber: string | null
  employeeName: string | null
  documentTypeId: string
  documentTypeCode: string | null
  documentTypeName: string | null
  fileId: string
  fileUrl: string
  originalFilename: string | null
  contentType: string | null
  sizeBytes: number
  title: string | null
  documentNumber: string | null
  issuedOn: string | null
  expiresOn: string | null
  notes: string
  uploadedByUserId: string | null
  createdAt: string
  updatedAt: string
}

export type Role = {
  code: string
  name: string
  description: string | null
  systemRole: boolean
  createdAt: string
  permissionCodes: string[]
  assignedUserCount: number
}

export type CatalogPermission = {
  code: string
  module: string
  description: string | null
}

export type UserProfile = {
  userId: string
  firstName: string | null
  lastName: string | null
  phone: string | null
  timezone: string | null
  city: string | null
  region: string | null
  postalCode: string | null
  country: string | null
  bio: string | null
}

export type SecurityOverview = {
  emailVerified: boolean
  pendingEmail: string | null
  mustChangePassword: boolean
  mfaEnabled: boolean
  activeSessionCount: number
}

export type SessionSummary = {
  familyId: string
  createdAt: string
  lastUsedAt: string | null
  label: string | null
  current: boolean
}

export type MfaStatus = {
  enabled: boolean
  enrollmentPending: boolean
  unusedRecoveryCodes: number
}

export type MfaEnrollmentStart = {
  secretBase32: string
  otpauthUri: string
  expiresAt: string
}

export type AuditLog = {
  id: string
  eventType: string
  actionTitle: string
  actionSummary: string
  category: string
  module: string
  outcome: string
  outcomeLabel: string
  actorDisplayName: string | null
  actorEmail: string | null
  targetDisplayName: string | null
  targetEmail: string | null
  clientIp: string | null
  userAgent: string | null
  deviceSummary: string | null
  country: string | null
  city: string | null
  locationSummary: string | null
  macAddress: string | null
  createdAt: string
}

export type AuditEventType = {
  code: string
  title: string
  category: string
}

export type Organisation = {
  id: string
  code: string
  legalName: string
  tradeName: string
  logoUrl: string | null
  registrationNumber: string | null
  taxId: string | null
  email: string | null
  phone: string | null
  website: string | null
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  region: string | null
  postalCode: string | null
  countryCode: string | null
  timezone: string
  defaultCurrency: string
  status: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type Warehouse = {
  id: string
  organisationId: string
  code: string
  name: string
  status: string
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  region: string | null
  postalCode: string | null
  countryCode: string | null
  latitude: number | null
  longitude: number | null
  timezone: string
  totalAreaSqm: number | null
  storageCapacityM3: number | null
  dockDoorCount: number | null
  operatingHours: string | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  managerEmployeeId: string | null
  managerEmployeeNumber: string | null
  managerName: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type StructureSummary = {
  warehouseId: string
  zones: number
  areas: number
  aisles: number
  racks: number
  shelves: number
  locations: number
}

export type CapacityAlert = {
  severity: 'INFO' | 'WARN' | 'CRITICAL' | string
  code: string
  message: string
}

export type CapacitySummary = {
  warehouseId: string
  warehouseAreaSqm: number | null
  warehouseCapacityM3: number | null
  locationCount: number
  locationsWithVolumeCap: number
  locationsWithWeightCap: number
  locationsWithQtyCap: number
  configuredVolumeM3: number
  configuredWeightKg: number
  configuredQty: number
  usedVolumeM3: number
  usedWeightKg: number
  usedQty: number
  volumeUtilizationPct: number | null
  liveVolumeUtilizationPct: number | null
  alerts: CapacityAlert[]
}

export type StructureLayoutRack = {
  id: string
  code: string
  name: string
  active: boolean
  shelfCount: number
  locationCount: number
}

export type StructureLayoutAisle = {
  id: string
  code: string
  name: string
  active: boolean
  rackCount: number
  shelfCount: number
  locationCount: number
  racks: StructureLayoutRack[]
}

export type StructureLayoutArea = {
  id: string
  code: string
  name: string
  active: boolean
  aisleCount: number
  rackCount: number
  shelfCount: number
  locationCount: number
  aisles: StructureLayoutAisle[]
}

export type StructureLayoutZone = {
  id: string
  code: string
  name: string
  zoneType: string
  active: boolean
  mapX: number | null
  mapY: number | null
  mapW: number | null
  mapH: number | null
  areaCount: number
  aisleCount: number
  rackCount: number
  shelfCount: number
  locationCount: number
  areas: StructureLayoutArea[]
}

export type StructureLayout = {
  warehouseId: string
  zones: StructureLayoutZone[]
}

export type StorageZone = {
  id: string
  warehouseId: string
  code: string
  name: string
  zoneType: string
  active: boolean
  mapX: number | null
  mapY: number | null
  mapW: number | null
  mapH: number | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type StorageArea = {
  id: string
  warehouseId: string
  zoneId: string
  code: string
  name: string
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type StorageAisle = {
  id: string
  warehouseId: string
  zoneId: string
  areaId: string
  code: string
  name: string
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type StorageRack = {
  id: string
  warehouseId: string
  zoneId: string
  areaId: string
  aisleId: string
  code: string
  name: string
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type StorageShelf = {
  id: string
  warehouseId: string
  rackId: string
  code: string
  name: string
  levelNo: number | null
  active: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export type StorageLocation = {
  id: string
  warehouseId: string
  shelfId: string
  code: string
  fullCode: string
  barcode: string | null
  name: string
  locationType: string
  status: string
  maxWeightKg: number | null
  maxVolumeM3: number | null
  maxQty: number | null
  currentWeightKg: number
  currentVolumeM3: number
  currentQty: number
  notes: string
  createdAt: string
  updatedAt: string
}

export type Department = {
  id: string
  warehouseId: string
  warehouseCode?: string | null
  warehouseName?: string | null
  code: string
  name: string
  status: string
  functionType: string
  floorZone: string | null
  costCenter: string | null
  managerTitle: string | null
  headcountTarget: number | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type JobPosition = {
  id: string
  departmentId: string
  departmentCode?: string | null
  departmentName?: string | null
  warehouseId?: string | null
  warehouseCode?: string | null
  code: string
  name: string
  status: string
  jobFamily: string
  seniorityLevel: string
  supervisory: boolean
  requiresForkliftCertification: boolean
  requiresHazmatTraining: boolean
  headcountPlanned: number | null
  shiftPattern: string
  description: string
  createdAt: string
  updatedAt: string
}

export type StoredFile = {
  id: string
  url: string
  originalFilename: string
  contentType: string
  sizeBytes: number
  createdAt: string
}

export type AttendanceRecord = {
  id: string
  employeeId: string
  employeeNumber: string | null
  employeeName: string | null
  warehouseId: string | null
  warehouseCode: string | null
  departmentId: string | null
  departmentCode: string | null
  shiftId: string | null
  shiftCode: string | null
  shiftName: string | null
  attendanceDate: string
  scheduledStartAt: string | null
  scheduledEndAt: string | null
  checkInAt: string | null
  checkOutAt: string | null
  breakMinutes: number
  workedMinutes: number
  lateMinutes: number
  earlyDepartureMinutes: number
  overtimeMinutes: number
  attendanceStatus: string
  validationStatus: string
  source: string
  notes: string | null
  manualReason: string | null
  createdByUserId: string | null
  updatedByUserId: string | null
  validatedByUserId: string | null
  validatedAt: string | null
  createdAt: string
  updatedAt: string
}

export type WorkShift = {
  id: string
  warehouseId: string
  departmentId: string | null
  positionId: string | null
  warehouseCode: string | null
  departmentCode: string | null
  positionCode: string | null
  code: string
  name: string
  startTime: string
  endTime: string
  breakMinutes: number
  graceLateMinutes: number
  graceEarlyMinutes: number
  crossesMidnight: boolean
  active: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type LeaveRequest = {
  id: string
  employeeId: string
  employeeNumber: string | null
  employeeName: string | null
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  status: string
  reviewerComment: string | null
  fileId: string | null
  fileUrl: string | null
  originalFilename: string | null
  contentType: string | null
  sizeBytes: number | null
  requestedByUserId: string
  reviewedByUserId: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export type AttendanceCorrection = {
  id: string
  attendanceId: string
  attendanceDate: string | null
  employeeId: string | null
  employeeNumber: string | null
  employeeName: string | null
  requestedCheckInAt: string | null
  requestedCheckOutAt: string | null
  originalCheckInAt: string | null
  originalCheckOutAt: string | null
  reason: string
  status: string
  reviewerComment: string | null
  requestedByUserId: string | null
  reviewedByUserId: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export type AttendancePeriod = {
  id: string
  year: number
  month: number
  status: string
  closedAt: string | null
  closedByUserId: string | null
  reopenReason: string | null
  reopenedAt: string | null
  reopenedByUserId: string | null
  summaryJson: string | null
  createdAt: string
  updatedAt: string
}

export type AttendanceDashboard = {
  date: string
  total: number
  present: number
  late: number
  absent: number
  incomplete: number
  earlyDeparture: number
  overtime: number
  onLeave: number
  pendingValidation: number
}

export type ProductCategory = {
  id: string
  code: string
  name: string
  description: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type UnitOfMeasure = {
  id: string
  code: string
  name: string
  description: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type ProductTrackingMode = 'NONE' | 'LOT' | 'SERIAL'

export type Product = {
  id: string
  sku: string
  name: string
  description: string
  categoryId: string | null
  categoryCode: string | null
  categoryName: string | null
  unitOfMeasureId: string
  unitOfMeasureCode: string | null
  unitOfMeasureName: string | null
  barcode: string | null
  internalRef: string | null
  qrPayload: string | null
  standardCost: number | null
  currency: string
  status: string
  trackingMode: ProductTrackingMode
  shelfLifeDays: number | null
  minStock: number | null
  maxStock: number | null
  weightKg: number | null
  lengthCm: number | null
  widthCm: number | null
  heightCm: number | null
  storageRequirements: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type UnitConversion = {
  id: string
  fromUomId: string
  fromUomCode: string | null
  fromUomName: string | null
  toUomId: string
  toUomCode: string | null
  toUomName: string | null
  factor: number
  description: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type StockBalance = {
  id: string
  warehouseId: string
  locationId: string
  productId: string
  lotId: string | null
  qtyOnHand: number
  qtyReserved: number
  qtyBlocked: number
  qtyAvailable: number
  createdAt: string
  updatedAt: string
}

export type StockLot = {
  id: string
  productId: string
  lotCode: string
  manufacturedOn: string | null
  expiresOn: string | null
  status: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type StockSerial = {
  id: string
  productId: string
  lotId: string | null
  serialCode: string
  status: string
  locationId: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type StockAlert = {
  id: string
  alertType: string
  warehouseId: string | null
  productId: string
  lotId: string | null
  message: string
  severity: string
  acknowledged: boolean
  createdAt: string
  updatedAt: string
}

export type StockValuationLine = {
  warehouseId: string
  productId: string
  productSku: string
  productName: string
  qtyOnHand: number
  standardCost: number
  currency: string
  value: number
}

export type StockValuation = {
  lines: StockValuationLine[]
  totalValue: number
}

export type StockAllocationLine = {
  balanceId: string
  locationId: string
  lotId: string | null
  availableQty: number
  allocatedQty: number
}

export type StockAllocation = {
  strategy: string
  lines: StockAllocationLine[]
}

export type StockReservation = {
  id: string
  warehouseId: string
  locationId: string
  productId: string
  lotId: string | null
  balanceId: string
  qty: number
  status: string
  reference: string | null
  notes: string
  createdAt: string
  updatedAt: string
  releasedAt: string | null
}







