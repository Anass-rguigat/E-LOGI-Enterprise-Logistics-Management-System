package com.company.application.tms.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import com.company.application.tms.TmsDriver;
import com.company.application.tms.TmsDriverDocType;
import com.company.application.tms.TmsDriverDocument;
import com.company.application.tms.TmsDriverOpsStatus;
import com.company.application.tms.TmsDriverShift;
import com.company.application.tms.TmsDriverShiftType;
import com.company.application.tms.TmsFleetService;
import com.company.application.tms.TmsFuelRecord;
import com.company.application.tms.TmsFuelType;
import com.company.application.tms.TmsGeofence;
import com.company.application.tms.TmsGeofenceEvent;
import com.company.application.tms.TmsGeofenceTrigger;
import com.company.application.tms.TmsGpsProvider;
import com.company.application.tms.TmsPositionSource;
import com.company.application.tms.TmsTrackingAlert;
import com.company.application.tms.TmsTrackingAlertType;
import com.company.application.tms.TmsTrackingService;
import com.company.application.tms.TmsVehiclePosition;
import com.company.application.tms.TmsLicenseClass;
import com.company.application.tms.TmsHistoryRow;
import com.company.application.tms.TmsIncident;
import com.company.application.tms.TmsIncidentCategory;
import com.company.application.tms.TmsIncidentSeverity;
import com.company.application.tms.TmsIncidentStatus;
import com.company.application.tms.TmsLocation;
import com.company.application.tms.TmsLocationType;
import com.company.application.tms.TmsLoadingDiscrepancy;
import com.company.application.tms.TmsLoadingDiscrepancyStatus;
import com.company.application.tms.TmsLoadingDiscrepancyType;
import com.company.application.tms.TmsLoadingLineStatus;
import com.company.application.tms.TmsLoadingPlan;
import com.company.application.tms.TmsLoadingPlanLine;
import com.company.application.tms.TmsLoadingPlanStatus;
import com.company.application.tms.TmsLoadingScan;
import com.company.application.tms.TmsLoadingScanResult;
import com.company.application.tms.TmsMaintOrderStatus;
import com.company.application.tms.TmsMaintOrderType;
import com.company.application.tms.TmsMaintScheduleType;
import com.company.application.tms.TmsMaintenanceOrder;
import com.company.application.tms.TmsMaintenancePart;
import com.company.application.tms.TmsMaintenanceSchedule;
import com.company.application.tms.TmsReturnGoods;
import com.company.application.tms.TmsReturnGoodsStatus;
import com.company.application.tms.TmsUnloadConfirmation;
import com.company.application.tms.TmsModeCategory;
import com.company.application.tms.TmsPriority;
import com.company.application.tms.TmsVehicleDocType;
import com.company.application.tms.TmsVehicleDocument;
import com.company.application.tms.TmsVehicleOpsStatus;
import com.company.application.tms.TmsVehicleType;
import com.company.application.tms.TmsRequestStatus;
import com.company.application.tms.TmsShipment;
import com.company.application.tms.TmsShipmentGroup;
import com.company.application.tms.TmsServiceType;
import com.company.application.tms.TmsShipmentStatus;
import com.company.application.tms.TmsStopStatus;
import com.company.application.tms.TmsStopType;
import com.company.application.tms.TmsTransportMode;
import com.company.application.tms.TmsTransportRequest;
import com.company.application.tms.TmsTrip;
import com.company.application.tms.TmsTripEvent;
import com.company.application.tms.TmsTripService.StopInput;
import com.company.application.tms.TmsTripShipment;
import com.company.application.tms.TmsTripStatus;
import com.company.application.tms.TmsTripStop;
import com.company.application.tms.TmsTripService.TmsDashboard;
import com.company.application.tms.TmsVehicle;

public final class TmsDtos {

    private TmsDtos() {
    }

    public record ModeResponse(
            UUID id,
            UUID organisationId,
            String code,
            String name,
            String description,
            TmsModeCategory category,
            BigDecimal avgSpeedKmh,
            BigDecimal maxSpeedKmh,
            BigDecimal costPerKm,
            BigDecimal costPerHour,
            BigDecimal co2GPerKm,
            int defaultLoadMinutes,
            int defaultUnloadMinutes,
            BigDecimal transitBufferPct,
            boolean requiresDriver,
            boolean requiresVehicle,
            boolean hazmatAllowed,
            boolean refrigeratedCapable,
            boolean systemMode,
            String notes,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
        static ModeResponse from(TmsTransportMode m) {
            return new ModeResponse(
                    m.getId(),
                    m.getOrganisationId(),
                    m.getCode(),
                    m.getName(),
                    m.getDescription(),
                    m.getCategory(),
                    m.getAvgSpeedKmh(),
                    m.getMaxSpeedKmh(),
                    m.getCostPerKm(),
                    m.getCostPerHour(),
                    m.getCo2GPerKm(),
                    m.getDefaultLoadMinutes(),
                    m.getDefaultUnloadMinutes(),
                    m.getTransitBufferPct(),
                    m.isRequiresDriver(),
                    m.isRequiresVehicle(),
                    m.isHazmatAllowed(),
                    m.isRefrigeratedCapable(),
                    m.isSystemMode(),
                    m.getNotes(),
                    m.isActive(),
                    m.getCreatedAt(),
                    m.getUpdatedAt());
        }
    }

    public record CreateModeRequest(
            UUID organisationId,
            String code,
            @NotBlank String name,
            String description,
            TmsModeCategory category,
            BigDecimal avgSpeedKmh,
            BigDecimal maxSpeedKmh,
            BigDecimal costPerKm,
            BigDecimal costPerHour,
            BigDecimal co2GPerKm,
            Integer defaultLoadMinutes,
            Integer defaultUnloadMinutes,
            BigDecimal transitBufferPct,
            Boolean requiresDriver,
            Boolean requiresVehicle,
            Boolean hazmatAllowed,
            Boolean refrigeratedCapable,
            String notes,
            Boolean active
    ) {
    }

    public record UpdateModeRequest(
            String code,
            String name,
            String description,
            TmsModeCategory category,
            BigDecimal avgSpeedKmh,
            BigDecimal maxSpeedKmh,
            BigDecimal costPerKm,
            BigDecimal costPerHour,
            BigDecimal co2GPerKm,
            Integer defaultLoadMinutes,
            Integer defaultUnloadMinutes,
            BigDecimal transitBufferPct,
            Boolean requiresDriver,
            Boolean requiresVehicle,
            Boolean hazmatAllowed,
            Boolean refrigeratedCapable,
            String notes,
            Boolean active
    ) {
    }

    public record LocationResponse(
            UUID id,
            UUID organisationId,
            String code,
            String name,
            TmsLocationType locationType,
            String address,
            String city,
            String country,
            BigDecimal latitude,
            BigDecimal longitude,
            UUID warehouseId,
            boolean active,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static LocationResponse from(TmsLocation l) {
            return new LocationResponse(
                    l.getId(), l.getOrganisationId(), l.getCode(), l.getName(), l.getLocationType(),
                    l.getAddress(), l.getCity(), l.getCountry(), l.getLatitude(), l.getLongitude(),
                    l.getWarehouseId(), l.isActive(), l.getNotes(), l.getCreatedAt(), l.getUpdatedAt());
        }
    }

    public record CreateLocationRequest(
            @NotNull UUID organisationId,
            String code,
            @NotBlank String name,
            TmsLocationType locationType,
            String address,
            String city,
            String country,
            BigDecimal latitude,
            BigDecimal longitude,
            UUID warehouseId,
            Boolean active,
            String notes
    ) {
    }

    public record ImportWarehousesRequest(@NotNull UUID organisationId) {
    }

    public record UpdateLocationRequest(
            String code,
            String name,
            TmsLocationType locationType,
            String address,
            String city,
            String country,
            BigDecimal latitude,
            BigDecimal longitude,
            UUID warehouseId,
            Boolean active,
            String notes
    ) {
    }

    public record VehicleResponse(
            UUID id,
            UUID organisationId,
            String code,
            String plateNumber,
            String name,
            UUID modeId,
            TmsVehicleType vehicleType,
            String make,
            String model,
            Integer modelYear,
            String vin,
            String color,
            BigDecimal maxWeightKg,
            BigDecimal maxVolumeM3,
            int maxPallets,
            BigDecimal lengthM,
            BigDecimal widthM,
            BigDecimal heightM,
            TmsFuelType fuelType,
            BigDecimal fuelCapacityL,
            BigDecimal odometerKm,
            TmsVehicleOpsStatus operationalStatus,
            UUID homeLocationId,
            LocalDate insuranceExpiry,
            LocalDate registrationExpiry,
            LocalDate technicalInspectionExpiry,
            LocalDate lastServiceAt,
            LocalDate nextServiceAt,
            String gpsDeviceId,
            TmsGpsProvider gpsProvider,
            Instant gpsLastSeenAt,
            BigDecimal gpsLastLat,
            BigDecimal gpsLastLng,
            boolean active,
            boolean availableForAssignment,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static VehicleResponse from(TmsVehicle v) {
            return new VehicleResponse(
                    v.getId(),
                    v.getOrganisationId(),
                    v.getCode(),
                    v.getPlateNumber(),
                    v.getName(),
                    v.getModeId(),
                    v.getVehicleType(),
                    v.getMake(),
                    v.getModel(),
                    v.getModelYear(),
                    v.getVin(),
                    v.getColor(),
                    v.getMaxWeightKg(),
                    v.getMaxVolumeM3(),
                    v.getMaxPallets(),
                    v.getLengthM(),
                    v.getWidthM(),
                    v.getHeightM(),
                    v.getFuelType(),
                    v.getFuelCapacityL(),
                    v.getOdometerKm(),
                    v.getOperationalStatus(),
                    v.getHomeLocationId(),
                    v.getInsuranceExpiry(),
                    v.getRegistrationExpiry(),
                    v.getTechnicalInspectionExpiry(),
                    v.getLastServiceAt(),
                    v.getNextServiceAt(),
                    v.getGpsDeviceId(),
                    v.getGpsProvider(),
                    v.getGpsLastSeenAt(),
                    v.getGpsLastLat(),
                    v.getGpsLastLng(),
                    v.isActive(),
                    TmsFleetService.isAvailableForAssignment(v),
                    v.getNotes(),
                    v.getCreatedAt(),
                    v.getUpdatedAt());
        }
    }

    public record CreateVehicleRequest(
            @NotNull UUID organisationId,
            String code,
            @NotBlank String plateNumber,
            String name,
            @NotNull UUID modeId,
            TmsVehicleType vehicleType,
            String make,
            String model,
            Integer modelYear,
            String vin,
            String color,
            BigDecimal maxWeightKg,
            BigDecimal maxVolumeM3,
            Integer maxPallets,
            BigDecimal lengthM,
            BigDecimal widthM,
            BigDecimal heightM,
            TmsFuelType fuelType,
            BigDecimal fuelCapacityL,
            BigDecimal odometerKm,
            TmsVehicleOpsStatus operationalStatus,
            UUID homeLocationId,
            LocalDate insuranceExpiry,
            LocalDate registrationExpiry,
            LocalDate technicalInspectionExpiry,
            LocalDate lastServiceAt,
            LocalDate nextServiceAt,
            String gpsDeviceId,
            TmsGpsProvider gpsProvider,
            Boolean active,
            String notes
    ) {
    }

    public record UpdateVehicleRequest(
            String code,
            String plateNumber,
            String name,
            UUID modeId,
            TmsVehicleType vehicleType,
            String make,
            String model,
            Integer modelYear,
            String vin,
            String color,
            BigDecimal maxWeightKg,
            BigDecimal maxVolumeM3,
            Integer maxPallets,
            BigDecimal lengthM,
            BigDecimal widthM,
            BigDecimal heightM,
            TmsFuelType fuelType,
            BigDecimal fuelCapacityL,
            BigDecimal odometerKm,
            TmsVehicleOpsStatus operationalStatus,
            UUID homeLocationId,
            LocalDate insuranceExpiry,
            LocalDate registrationExpiry,
            LocalDate technicalInspectionExpiry,
            LocalDate lastServiceAt,
            LocalDate nextServiceAt,
            String gpsDeviceId,
            TmsGpsProvider gpsProvider,
            Boolean active,
            String notes
    ) {
    }

    public record VehicleDocumentResponse(
            UUID id,
            UUID organisationId,
            UUID vehicleId,
            TmsVehicleDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static VehicleDocumentResponse from(TmsVehicleDocument d) {
            return new VehicleDocumentResponse(
                    d.getId(),
                    d.getOrganisationId(),
                    d.getVehicleId(),
                    d.getDocType(),
                    d.getTitle(),
                    d.getDocumentNumber(),
                    d.getIssuedOn(),
                    d.getExpiresOn(),
                    d.getFileId(),
                    d.getNotes(),
                    d.getCreatedAt(),
                    d.getUpdatedAt());
        }
    }

    public record CreateVehicleDocumentRequest(
            @NotNull TmsVehicleDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
    }

    public record UpdateVehicleDocumentRequest(
            TmsVehicleDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
    }

    public record VehicleAssignmentHistoryResponse(
            UUID tripId,
            String tripNumber,
            String title,
            TmsTripStatus status,
            UUID driverId,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            Instant actualDeparture,
            Instant actualArrival,
            BigDecimal plannedDistanceKm,
            Instant createdAt
    ) {
    }

    public record DriverResponse(
            UUID id,
            UUID organisationId,
            String code,
            UUID employeeId,
            String employeeNumber,
            String fullName,
            String email,
            String phone,
            UUID userId,
            String licenseNo,
            TmsLicenseClass licenseClass,
            LocalDate licenseExpiry,
            LocalDate medicalExpiry,
            UUID homeLocationId,
            BigDecimal maxDailyHours,
            BigDecimal maxWeeklyHours,
            BigDecimal restHoursMin,
            TmsDriverOpsStatus operationalStatus,
            boolean active,
            boolean availableForAssignment,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CreateDriverRequest(
            @NotNull UUID organisationId,
            String code,
            @NotNull UUID employeeId,
            String licenseNo,
            TmsLicenseClass licenseClass,
            LocalDate licenseExpiry,
            LocalDate medicalExpiry,
            UUID homeLocationId,
            BigDecimal maxDailyHours,
            BigDecimal maxWeeklyHours,
            BigDecimal restHoursMin,
            TmsDriverOpsStatus operationalStatus,
            Boolean active,
            String notes
    ) {
    }

    public record UpdateDriverRequest(
            String code,
            UUID employeeId,
            String licenseNo,
            TmsLicenseClass licenseClass,
            LocalDate licenseExpiry,
            LocalDate medicalExpiry,
            UUID homeLocationId,
            BigDecimal maxDailyHours,
            BigDecimal maxWeeklyHours,
            BigDecimal restHoursMin,
            TmsDriverOpsStatus operationalStatus,
            Boolean active,
            String notes
    ) {
    }

    public record DriverDocumentResponse(
            UUID id,
            UUID organisationId,
            UUID driverId,
            TmsDriverDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static DriverDocumentResponse from(TmsDriverDocument d) {
            return new DriverDocumentResponse(
                    d.getId(),
                    d.getOrganisationId(),
                    d.getDriverId(),
                    d.getDocType(),
                    d.getTitle(),
                    d.getDocumentNumber(),
                    d.getIssuedOn(),
                    d.getExpiresOn(),
                    d.getFileId(),
                    d.getNotes(),
                    d.getCreatedAt(),
                    d.getUpdatedAt());
        }
    }

    public record CreateDriverDocumentRequest(
            @NotNull TmsDriverDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
    }

    public record UpdateDriverDocumentRequest(
            TmsDriverDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
    }

    public record DriverShiftResponse(
            UUID id,
            UUID organisationId,
            UUID driverId,
            TmsDriverShiftType shiftType,
            Instant startsAt,
            Instant endsAt,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static DriverShiftResponse from(TmsDriverShift s) {
            return new DriverShiftResponse(
                    s.getId(),
                    s.getOrganisationId(),
                    s.getDriverId(),
                    s.getShiftType(),
                    s.getStartsAt(),
                    s.getEndsAt(),
                    s.getNotes(),
                    s.getCreatedAt(),
                    s.getUpdatedAt());
        }
    }

    public record CreateDriverShiftRequest(
            @NotNull Instant startsAt,
            @NotNull Instant endsAt,
            TmsDriverShiftType shiftType,
            String notes
    ) {
    }

    public record UpdateDriverShiftRequest(
            Instant startsAt,
            Instant endsAt,
            TmsDriverShiftType shiftType,
            String notes
    ) {
    }

    public record DriverAssignmentHistoryResponse(
            UUID tripId,
            String tripNumber,
            String title,
            TmsTripStatus status,
            UUID vehicleId,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            Instant actualDeparture,
            Instant actualArrival,
            BigDecimal plannedDistanceKm,
            Instant createdAt
    ) {
    }

    public record DriverPerformanceResponse(
            UUID driverId,
            int tripsTotal,
            int tripsCompleted,
            int tripsCancelled,
            int tripsActive,
            BigDecimal totalDistanceKm,
            int onTimeCompletions,
            int lateCompletions
    ) {
    }

    public record FuelRecordResponse(
            UUID id,
            UUID organisationId,
            UUID vehicleId,
            UUID driverId,
            Instant fueledAt,
            BigDecimal quantityL,
            BigDecimal unitPrice,
            BigDecimal totalCost,
            String currency,
            BigDecimal odometerKm,
            TmsFuelType fuelType,
            String stationName,
            boolean fullTank,
            BigDecimal previousOdometerKm,
            BigDecimal distanceSincePrevKm,
            BigDecimal consumptionLPer100Km,
            BigDecimal expectedLPer100Km,
            boolean abnormal,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static FuelRecordResponse from(TmsFuelRecord r) {
            return new FuelRecordResponse(
                    r.getId(),
                    r.getOrganisationId(),
                    r.getVehicleId(),
                    r.getDriverId(),
                    r.getFueledAt(),
                    r.getQuantityL(),
                    r.getUnitPrice(),
                    r.getTotalCost(),
                    r.getCurrency(),
                    r.getOdometerKm(),
                    r.getFuelType(),
                    r.getStationName(),
                    r.isFullTank(),
                    r.getPreviousOdometerKm(),
                    r.getDistanceSincePrevKm(),
                    r.getConsumptionLPer100Km(),
                    r.getExpectedLPer100Km(),
                    r.isAbnormal(),
                    r.getNotes(),
                    r.getCreatedAt(),
                    r.getUpdatedAt());
        }
    }

    public record CreateFuelRecordRequest(
            @NotNull UUID organisationId,
            @NotNull UUID vehicleId,
            UUID driverId,
            Instant fueledAt,
            @NotNull BigDecimal quantityL,
            BigDecimal unitPrice,
            String currency,
            @NotNull BigDecimal odometerKm,
            TmsFuelType fuelType,
            String stationName,
            Boolean fullTank,
            String notes
    ) {
    }

    public record UpdateFuelRecordRequest(
            UUID driverId,
            Instant fueledAt,
            BigDecimal quantityL,
            BigDecimal unitPrice,
            String currency,
            BigDecimal odometerKm,
            TmsFuelType fuelType,
            String stationName,
            Boolean fullTank,
            String notes
    ) {
    }

    public record FuelVehicleReportRow(
            UUID vehicleId,
            int records,
            BigDecimal totalQuantityL,
            BigDecimal totalCost,
            BigDecimal totalDistanceKm,
            BigDecimal avgConsumptionLPer100Km,
            int abnormalCount
    ) {
    }

    public record FuelConsumptionReportResponse(
            Instant from,
            Instant to,
            int records,
            BigDecimal totalQuantityL,
            BigDecimal totalCost,
            int abnormalCount,
            List<FuelVehicleReportRow> vehicles
    ) {
    }

    public record MaintenanceScheduleResponse(
            UUID id,
            UUID organisationId,
            UUID vehicleId,
            String title,
            TmsMaintScheduleType scheduleType,
            BigDecimal intervalKm,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneOdometerKm,
            LocalDate nextDueAt,
            BigDecimal nextDueOdometerKm,
            boolean active,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static MaintenanceScheduleResponse from(TmsMaintenanceSchedule s) {
            return new MaintenanceScheduleResponse(
                    s.getId(), s.getOrganisationId(), s.getVehicleId(), s.getTitle(), s.getScheduleType(),
                    s.getIntervalKm(), s.getIntervalDays(), s.getLastDoneAt(), s.getLastDoneOdometerKm(),
                    s.getNextDueAt(), s.getNextDueOdometerKm(), s.isActive(), s.getNotes(),
                    s.getCreatedAt(), s.getUpdatedAt());
        }
    }

    public record CreateMaintenanceScheduleRequest(
            @NotNull UUID organisationId,
            @NotNull UUID vehicleId,
            @NotBlank String title,
            TmsMaintScheduleType scheduleType,
            BigDecimal intervalKm,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneOdometerKm,
            String notes,
            Boolean active
    ) {
    }

    public record UpdateMaintenanceScheduleRequest(
            String title,
            TmsMaintScheduleType scheduleType,
            BigDecimal intervalKm,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneOdometerKm,
            Boolean active,
            String notes
    ) {
    }

    public record MaintenanceOrderResponse(
            UUID id,
            UUID organisationId,
            String number,
            UUID vehicleId,
            UUID scheduleId,
            UUID requestedByDriverId,
            TmsMaintOrderType orderType,
            TmsMaintOrderStatus status,
            TmsPriority priority,
            String title,
            String description,
            boolean immobilizeVehicle,
            boolean vehicleWasImmobilized,
            BigDecimal laborCost,
            BigDecimal partsCost,
            BigDecimal otherCost,
            BigDecimal totalCost,
            String currency,
            BigDecimal odometerAtService,
            String vendorName,
            Instant requestedAt,
            Instant startedAt,
            Instant completedAt,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static MaintenanceOrderResponse from(TmsMaintenanceOrder o) {
            return new MaintenanceOrderResponse(
                    o.getId(), o.getOrganisationId(), o.getNumber(), o.getVehicleId(), o.getScheduleId(),
                    o.getRequestedByDriverId(), o.getOrderType(), o.getStatus(), o.getPriority(),
                    o.getTitle(), o.getDescription(), o.isImmobilizeVehicle(), o.isVehicleWasImmobilized(),
                    o.getLaborCost(), o.getPartsCost(), o.getOtherCost(), o.getTotalCost(), o.getCurrency(),
                    o.getOdometerAtService(), o.getVendorName(), o.getRequestedAt(), o.getStartedAt(),
                    o.getCompletedAt(), o.getNotes(), o.getCreatedAt(), o.getUpdatedAt());
        }
    }

    public record CreateMaintenanceOrderRequest(
            @NotNull UUID organisationId,
            @NotNull UUID vehicleId,
            UUID scheduleId,
            UUID requestedByDriverId,
            TmsMaintOrderType orderType,
            TmsPriority priority,
            @NotBlank String title,
            String description,
            Boolean immobilizeVehicle,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal odometerAtService,
            String vendorName,
            String notes
    ) {
    }

    public record UpdateMaintenanceOrderRequest(
            TmsMaintOrderType orderType,
            TmsPriority priority,
            String title,
            String description,
            Boolean immobilizeVehicle,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal odometerAtService,
            String vendorName,
            String notes
    ) {
    }

    public record AdvanceMaintenanceOrderRequest(@NotNull TmsMaintOrderStatus status) {
    }

    public record MaintenancePartResponse(
            UUID id,
            UUID organisationId,
            UUID orderId,
            String partCode,
            String partName,
            BigDecimal quantity,
            BigDecimal unitCost,
            BigDecimal totalCost,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static MaintenancePartResponse from(TmsMaintenancePart p) {
            return new MaintenancePartResponse(
                    p.getId(), p.getOrganisationId(), p.getOrderId(), p.getPartCode(), p.getPartName(),
                    p.getQuantity(), p.getUnitCost(), p.getTotalCost(), p.getNotes(),
                    p.getCreatedAt(), p.getUpdatedAt());
        }
    }

    public record CreateMaintenancePartRequest(
            @NotBlank String partName,
            String partCode,
            BigDecimal quantity,
            BigDecimal unitCost,
            String notes
    ) {
    }

    public record MaintenanceReminderResponse(
            UUID scheduleId,
            UUID vehicleId,
            String title,
            TmsMaintScheduleType scheduleType,
            LocalDate nextDueAt,
            BigDecimal nextDueOdometerKm,
            BigDecimal currentOdometerKm,
            boolean overdue
    ) {
    }

    public record LoadingPlanResponse(
            UUID id,
            UUID organisationId,
            String number,
            UUID tripId,
            UUID vehicleId,
            TmsLoadingPlanStatus status,
            TmsPriority priority,
            String zoneCode,
            String zoneName,
            UUID assignedToUserId,
            String assignedToName,
            Instant plannedStartAt,
            Instant plannedEndAt,
            Instant startedAt,
            Instant validatedAt,
            UUID validatedBy,
            Instant authorizedAt,
            UUID authorizedBy,
            Instant departedAt,
            Instant arrivedAt,
            Instant unloadedAt,
            BigDecimal plannedWeightKg,
            BigDecimal plannedVolumeM3,
            int plannedPackages,
            int plannedPallets,
            BigDecimal loadedWeightKg,
            BigDecimal loadedVolumeM3,
            int loadedPackages,
            int loadedPallets,
            BigDecimal vehicleMaxWeightKg,
            BigDecimal vehicleMaxVolumeM3,
            Integer vehicleMaxPallets,
            boolean capacityOk,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static LoadingPlanResponse from(TmsLoadingPlan p) {
            return new LoadingPlanResponse(
                    p.getId(), p.getOrganisationId(), p.getNumber(), p.getTripId(), p.getVehicleId(),
                    p.getStatus(), p.getPriority(), p.getZoneCode(), p.getZoneName(),
                    p.getAssignedToUserId(), p.getAssignedToName(),
                    p.getPlannedStartAt(), p.getPlannedEndAt(), p.getStartedAt(),
                    p.getValidatedAt(), p.getValidatedBy(), p.getAuthorizedAt(), p.getAuthorizedBy(),
                    p.getDepartedAt(), p.getArrivedAt(), p.getUnloadedAt(),
                    p.getPlannedWeightKg(), p.getPlannedVolumeM3(), p.getPlannedPackages(), p.getPlannedPallets(),
                    p.getLoadedWeightKg(), p.getLoadedVolumeM3(), p.getLoadedPackages(), p.getLoadedPallets(),
                    p.getVehicleMaxWeightKg(), p.getVehicleMaxVolumeM3(), p.getVehicleMaxPallets(),
                    p.isCapacityOk(), p.getNotes(), p.getCreatedAt(), p.getUpdatedAt());
        }
    }

    public record CreateLoadingPlanRequest(
            @NotNull UUID organisationId,
            @NotNull UUID tripId,
            TmsPriority priority,
            String zoneCode,
            String zoneName,
            UUID assignedToUserId,
            String assignedToName,
            Instant plannedStartAt,
            Instant plannedEndAt,
            String notes
    ) {
    }

    public record UpdateLoadingPlanRequest(
            TmsPriority priority,
            String zoneCode,
            String zoneName,
            UUID assignedToUserId,
            String assignedToName,
            Instant plannedStartAt,
            Instant plannedEndAt,
            String notes
    ) {
    }

    public record LoadingLineResponse(
            UUID id,
            UUID organisationId,
            UUID planId,
            UUID shipmentId,
            String shipmentNumber,
            String barcode,
            int loadSequence,
            TmsPriority loadPriority,
            TmsLoadingLineStatus lineStatus,
            int plannedPackages,
            int plannedPallets,
            BigDecimal plannedWeightKg,
            BigDecimal plannedVolumeM3,
            int loadedPackages,
            int loadedPallets,
            BigDecimal loadedWeightKg,
            BigDecimal loadedVolumeM3,
            Instant confirmedAt,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static LoadingLineResponse from(TmsLoadingPlanLine l) {
            return new LoadingLineResponse(
                    l.getId(), l.getOrganisationId(), l.getPlanId(), l.getShipmentId(),
                    l.getShipmentNumber(), l.getBarcode(), l.getLoadSequence(), l.getLoadPriority(),
                    l.getLineStatus(), l.getPlannedPackages(), l.getPlannedPallets(),
                    l.getPlannedWeightKg(), l.getPlannedVolumeM3(),
                    l.getLoadedPackages(), l.getLoadedPallets(),
                    l.getLoadedWeightKg(), l.getLoadedVolumeM3(),
                    l.getConfirmedAt(), l.getNotes(), l.getCreatedAt(), l.getUpdatedAt());
        }
    }

    public record AddLoadingLineRequest(
            @NotNull UUID shipmentId,
            Integer loadSequence,
            TmsPriority loadPriority
    ) {
    }

    public record UpdateLoadingLineRequest(
            Integer loadSequence,
            TmsPriority loadPriority,
            TmsLoadingLineStatus lineStatus,
            Integer loadedPackages,
            Integer loadedPallets,
            BigDecimal loadedWeightKg,
            BigDecimal loadedVolumeM3,
            String notes
    ) {
    }

    public record ReorderLoadingLinesRequest(
            @NotNull List<UUID> lineIds
    ) {
    }

    public record LoadingScanRequest(
            @NotBlank String barcode,
            Integer quantity
    ) {
    }

    public record LoadingScanResponse(
            UUID id,
            UUID organisationId,
            UUID planId,
            UUID lineId,
            String barcode,
            int scannedQty,
            TmsLoadingScanResult result,
            UUID scannedBy,
            Instant scannedAt,
            String notes,
            Instant createdAt
    ) {
        static LoadingScanResponse from(TmsLoadingScan s) {
            return new LoadingScanResponse(
                    s.getId(), s.getOrganisationId(), s.getPlanId(), s.getLineId(),
                    s.getBarcode(), s.getScannedQty(), s.getResult(), s.getScannedBy(),
                    s.getScannedAt(), s.getNotes(), s.getCreatedAt());
        }
    }

    public record ValidateLoadingRequest(
            Boolean allowShortages
    ) {
    }

    public record LoadingDiscrepancyResponse(
            UUID id,
            UUID organisationId,
            UUID planId,
            UUID lineId,
            TmsLoadingDiscrepancyType discrepancyType,
            TmsLoadingDiscrepancyStatus status,
            int expectedQty,
            int actualQty,
            String description,
            String resolutionNotes,
            Instant resolvedAt,
            UUID resolvedBy,
            Instant createdAt,
            Instant updatedAt
    ) {
        static LoadingDiscrepancyResponse from(TmsLoadingDiscrepancy d) {
            return new LoadingDiscrepancyResponse(
                    d.getId(), d.getOrganisationId(), d.getPlanId(), d.getLineId(),
                    d.getDiscrepancyType(), d.getStatus(), d.getExpectedQty(), d.getActualQty(),
                    d.getDescription(), d.getResolutionNotes(), d.getResolvedAt(), d.getResolvedBy(),
                    d.getCreatedAt(), d.getUpdatedAt());
        }
    }

    public record CreateLoadingDiscrepancyRequest(
            UUID lineId,
            @NotNull TmsLoadingDiscrepancyType discrepancyType,
            Integer expectedQty,
            Integer actualQty,
            String description
    ) {
    }

    public record ResolveLoadingDiscrepancyRequest(
            @NotNull TmsLoadingDiscrepancyStatus status,
            String resolutionNotes
    ) {
    }

    public record UnloadConfirmationRequest(
            UUID shipmentId,
            Integer unloadedPackages,
            Integer unloadedPallets,
            String notes
    ) {
    }

    public record UnloadConfirmationResponse(
            UUID id,
            UUID organisationId,
            UUID tripId,
            UUID planId,
            UUID shipmentId,
            int unloadedPackages,
            int unloadedPallets,
            UUID confirmedBy,
            Instant confirmedAt,
            String notes,
            Instant createdAt
    ) {
        static UnloadConfirmationResponse from(TmsUnloadConfirmation u) {
            return new UnloadConfirmationResponse(
                    u.getId(), u.getOrganisationId(), u.getTripId(), u.getPlanId(), u.getShipmentId(),
                    u.getUnloadedPackages(), u.getUnloadedPallets(), u.getConfirmedBy(),
                    u.getConfirmedAt(), u.getNotes(), u.getCreatedAt());
        }
    }

    public record ReturnGoodsResponse(
            UUID id,
            UUID organisationId,
            String number,
            UUID tripId,
            UUID planId,
            UUID shipmentId,
            String reason,
            int quantity,
            TmsReturnGoodsStatus status,
            String notes,
            UUID reportedBy,
            Instant reportedAt,
            Instant receivedAt,
            Instant closedAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        static ReturnGoodsResponse from(TmsReturnGoods r) {
            return new ReturnGoodsResponse(
                    r.getId(), r.getOrganisationId(), r.getNumber(), r.getTripId(), r.getPlanId(),
                    r.getShipmentId(), r.getReason(), r.getQuantity(), r.getStatus(), r.getNotes(),
                    r.getReportedBy(), r.getReportedAt(), r.getReceivedAt(), r.getClosedAt(),
                    r.getCreatedAt(), r.getUpdatedAt());
        }
    }

    public record CreateReturnGoodsRequest(
            @NotNull UUID organisationId,
            UUID tripId,
            UUID planId,
            UUID shipmentId,
            String reason,
            Integer quantity,
            String notes
    ) {
    }

    public record AdvanceReturnGoodsRequest(
            @NotNull TmsReturnGoodsStatus status
    ) {
    }

    public record LiveVehicleResponse(
            UUID id,
            String code,
            String plateNumber,
            String name,
            TmsGpsProvider gpsProvider,
            String gpsDeviceId,
            boolean gpsEnabled,
            boolean hasFix,
            BigDecimal latitude,
            BigDecimal longitude,
            Instant lastSeenAt,
            BigDecimal speedKmh,
            BigDecimal headingDeg,
            BigDecimal accuracyM,
            String fixQuality,
            String trackingStatus,
            TmsVehicleOpsStatus operationalStatus,
            UUID activeTripId,
            String tripNumber,
            TmsTripStatus tripStatus,
            UUID driverId,
            String driverCode,
            String originCity,
            String destCity,
            Integer etaMinutes,
            boolean delayed
    ) {
        static LiveVehicleResponse from(TmsTrackingService.LiveVehicleView v) {
            return new LiveVehicleResponse(
                    v.id(), v.code(), v.plateNumber(), v.name(), v.gpsProvider(), v.gpsDeviceId(),
                    v.gpsEnabled(), v.hasFix(),
                    v.latitude(), v.longitude(), v.lastSeenAt(),
                    v.speedKmh(), v.headingDeg(),
                    v.accuracyM(), v.fixQuality(), v.trackingStatus(),
                    v.operationalStatus(),
                    v.activeTripId(), v.tripNumber(), v.tripStatus(),
                    v.driverId(), v.driverCode(),
                    v.originCity(), v.destCity(),
                    v.etaMinutes(), v.delayed());
        }
    }

    public record DriverShareRequest(UUID driverId) {
    }

    public record VehiclePositionResponse(
            UUID id,
            UUID organisationId,
            UUID vehicleId,
            UUID tripId,
            Instant recordedAt,
            BigDecimal latitude,
            BigDecimal longitude,
            BigDecimal speedKmh,
            BigDecimal headingDeg,
            BigDecimal accuracyM,
            TmsPositionSource source,
            Instant createdAt
    ) {
        static VehiclePositionResponse from(TmsVehiclePosition p) {
            return new VehiclePositionResponse(
                    p.getId(), p.getOrganisationId(), p.getVehicleId(), p.getTripId(),
                    p.getRecordedAt(), p.getLatitude(), p.getLongitude(),
                    p.getSpeedKmh(), p.getHeadingDeg(), p.getAccuracyM(),
                    p.getSource(), p.getCreatedAt());
        }
    }

    public record PositionIngestRequest(
            UUID organisationId,
            UUID vehicleId,
            String deviceId,
            @NotNull BigDecimal latitude,
            @NotNull BigDecimal longitude,
            BigDecimal speedKmh,
            BigDecimal headingDeg,
            BigDecimal accuracyM,
            Instant recordedAt,
            TmsPositionSource source,
            UUID tripId,
            String rawPayload
    ) {
    }

    public record DriverLiveIngestRequest(
            UUID driverId,
            @NotNull BigDecimal latitude,
            @NotNull BigDecimal longitude,
            BigDecimal speedKmh,
            BigDecimal headingDeg,
            BigDecimal accuracyM,
            Instant recordedAt
    ) {
    }

    public record DriverLiveSessionResponse(
            UUID driverId,
            String driverCode,
            UUID tripId,
            String tripNumber,
            TmsTripStatus tripStatus,
            UUID vehicleId,
            String vehicleCode,
            String plateNumber,
            String originCity,
            String destCity,
            GeoPointResponse origin,
            GeoPointResponse destination,
            String targetLabel,
            String targetKind,
            GeoPointResponse target,
            String targetAddress,
            boolean sharingActive,
            GeoPointResponse lastPosition
    ) {
        static DriverLiveSessionResponse from(TmsTrackingService.DriverLiveSessionView v) {
            return new DriverLiveSessionResponse(
                    v.driverId(), v.driverCode(),
                    v.tripId(), v.tripNumber(), v.tripStatus(),
                    v.vehicleId(), v.vehicleCode(), v.plateNumber(),
                    v.originCity(), v.destCity(),
                    GeoPointResponse.from(v.origin()), GeoPointResponse.from(v.destination()),
                    v.targetLabel(), v.targetKind(), GeoPointResponse.from(v.target()),
                    v.targetAddress(),
                    v.sharingActive(), GeoPointResponse.from(v.lastPosition()));
        }
    }

    public record GeoPointResponse(BigDecimal lat, BigDecimal lng, Instant at) {
        static GeoPointResponse from(TmsTrackingService.LivePoint p) {
            return p == null ? null : new GeoPointResponse(p.lat(), p.lng(), p.at());
        }
    }

    public record TripStopTrackResponse(
            UUID id,
            int seqNo,
            TmsStopType stopType,
            TmsStopStatus status,
            UUID locationId,
            String locationCode,
            String locationName,
            String city,
            BigDecimal lat,
            BigDecimal lng,
            Instant plannedArrival,
            Instant actualArrival,
            Instant plannedDeparture,
            Instant actualDeparture
    ) {
        static TripStopTrackResponse from(TmsTrackingService.StopView s) {
            return new TripStopTrackResponse(
                    s.id(), s.seqNo(), s.stopType(), s.status(),
                    s.locationId(), s.locationCode(), s.locationName(), s.city(),
                    s.lat(), s.lng(),
                    s.plannedArrival(), s.actualArrival(),
                    s.plannedDeparture(), s.actualDeparture());
        }
    }

    public record TripTrackResponse(
            UUID tripId,
            String number,
            TmsTripStatus status,
            UUID vehicleId,
            String vehicleCode,
            String plateNumber,
            UUID driverId,
            String driverCode,
            Instant scheduledDeparture,
            Instant actualDeparture,
            Instant scheduledArrival,
            Instant actualArrival,
            Integer etaMinutes,
            Instant etaAt,
            boolean delayed,
            BigDecimal plannedDistanceKm,
            BigDecimal actualDistanceKm,
            boolean plannedFromRoadNetwork,
            GeoPointResponse origin,
            GeoPointResponse destination,
            List<GeoPointResponse> plannedRoute,
            List<TripStopTrackResponse> stops,
            List<VehiclePositionResponse> positions
    ) {
        static TripTrackResponse from(TmsTrackingService.TripTrackView v) {
            return new TripTrackResponse(
                    v.tripId(), v.number(), v.status(), v.vehicleId(),
                    v.vehicleCode(), v.plateNumber(),
                    v.driverId(), v.driverCode(),
                    v.scheduledDeparture(), v.actualDeparture(),
                    v.scheduledArrival(), v.actualArrival(),
                    v.etaMinutes(), v.etaAt(), v.delayed(),
                    v.plannedDistanceKm(), v.actualDistanceKm(),
                    v.plannedFromRoadNetwork(),
                    GeoPointResponse.from(v.origin()), GeoPointResponse.from(v.destination()),
                    v.plannedRoute().stream().map(GeoPointResponse::from).toList(),
                    v.stops().stream().map(TripStopTrackResponse::from).toList(),
                    v.positions().stream().map(VehiclePositionResponse::from).toList());
        }
    }

    public record TrackingTimelineEventResponse(
            UUID id,
            String eventType,
            String message,
            Instant createdAt
    ) {
        static TrackingTimelineEventResponse from(TmsTripEvent e) {
            return new TrackingTimelineEventResponse(
                    e.getId(), e.getEventType(), e.getMessage(), e.getCreatedAt());
        }
    }

    public record ShipmentTrackResponse(
            UUID id,
            String number,
            String customerReference,
            TmsShipmentStatus status,
            String title,
            String originCity,
            String destCity,
            GeoPointResponse origin,
            GeoPointResponse destination,
            UUID tripId,
            String tripNumber,
            TmsTripStatus tripStatus,
            UUID vehicleId,
            String vehicleCode,
            String plateNumber,
            boolean gpsEnabled,
            UUID driverId,
            String driverCode,
            Instant scheduledDeparture,
            Instant actualDeparture,
            Instant scheduledArrival,
            Instant actualArrival,
            Integer etaMinutes,
            boolean delayed,
            GeoPointResponse lastPosition,
            boolean plannedFromRoadNetwork,
            List<GeoPointResponse> plannedRoute,
            List<VehiclePositionResponse> positions,
            List<TrackingTimelineEventResponse> events
    ) {
        static ShipmentTrackResponse from(TmsTrackingService.ShipmentTrackView v) {
            return new ShipmentTrackResponse(
                    v.id(), v.number(), v.customerReference(), v.status(), v.title(),
                    v.originCity(), v.destCity(),
                    GeoPointResponse.from(v.origin()), GeoPointResponse.from(v.destination()),
                    v.tripId(), v.tripNumber(), v.tripStatus(),
                    v.vehicleId(), v.vehicleCode(), v.plateNumber(), v.gpsEnabled(),
                    v.driverId(), v.driverCode(),
                    v.scheduledDeparture(), v.actualDeparture(),
                    v.scheduledArrival(), v.actualArrival(),
                    v.etaMinutes(), v.delayed(),
                    GeoPointResponse.from(v.lastPosition()),
                    v.plannedFromRoadNetwork(),
                    v.plannedRoute().stream().map(GeoPointResponse::from).toList(),
                    v.positions().stream().map(VehiclePositionResponse::from).toList(),
                    v.events().stream().map(TrackingTimelineEventResponse::from).toList());
        }
    }

    public record GeofenceResponse(
            UUID id,
            UUID organisationId,
            String name,
            UUID locationId,
            BigDecimal centerLat,
            BigDecimal centerLng,
            BigDecimal radiusM,
            TmsGeofenceTrigger triggerOn,
            boolean active,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static GeofenceResponse from(TmsGeofence g) {
            return new GeofenceResponse(
                    g.getId(), g.getOrganisationId(), g.getName(), g.getLocationId(),
                    g.getCenterLat(), g.getCenterLng(), g.getRadiusM(), g.getTriggerOn(),
                    g.isActive(), g.getNotes(), g.getCreatedAt(), g.getUpdatedAt());
        }
    }

    public record CreateGeofenceRequest(
            @NotNull UUID organisationId,
            @NotBlank String name,
            UUID locationId,
            BigDecimal centerLat,
            BigDecimal centerLng,
            BigDecimal radiusM,
            TmsGeofenceTrigger triggerOn,
            String notes
    ) {
    }

    public record UpdateGeofenceRequest(
            String name,
            BigDecimal centerLat,
            BigDecimal centerLng,
            BigDecimal radiusM,
            TmsGeofenceTrigger triggerOn,
            Boolean active,
            String notes
    ) {
    }

    public record GeofenceEventResponse(
            UUID id,
            UUID organisationId,
            UUID geofenceId,
            UUID vehicleId,
            UUID tripId,
            String eventType,
            BigDecimal latitude,
            BigDecimal longitude,
            Instant occurredAt,
            String message
    ) {
        static GeofenceEventResponse from(TmsGeofenceEvent e) {
            return new GeofenceEventResponse(
                    e.getId(), e.getOrganisationId(), e.getGeofenceId(), e.getVehicleId(),
                    e.getTripId(), e.getEventType(), e.getLatitude(), e.getLongitude(),
                    e.getOccurredAt(), e.getMessage());
        }
    }

    public record TrackingAlertResponse(
            UUID id,
            UUID organisationId,
            TmsTrackingAlertType alertType,
            String severity,
            UUID tripId,
            UUID shipmentId,
            UUID vehicleId,
            UUID geofenceId,
            String title,
            String message,
            boolean acknowledged,
            Instant acknowledgedAt,
            Instant createdAt
    ) {
        static TrackingAlertResponse from(TmsTrackingAlert a) {
            return new TrackingAlertResponse(
                    a.getId(), a.getOrganisationId(), a.getAlertType(), a.getSeverity(),
                    a.getTripId(), a.getShipmentId(), a.getVehicleId(), a.getGeofenceId(),
                    a.getTitle(), a.getMessage(), a.isAcknowledged(), a.getAcknowledgedAt(),
                    a.getCreatedAt());
        }
    }

    public record IssuePublicTokenRequest(Instant expiresAt) {
    }

    public record IssuedPublicTokenResponse(
            UUID id,
            String token,
            String tokenPrefix,
            Instant expiresAt,
            UUID shipmentId,
            String publicPath
    ) {
        static IssuedPublicTokenResponse from(TmsTrackingService.IssuedToken t) {
            return new IssuedPublicTokenResponse(
                    t.id(), t.token(), t.tokenPrefix(), t.expiresAt(), t.shipmentId(),
                    "/track/" + t.token());
        }
    }

    public record PublicTrackResponse(
            String shipmentNumber,
            String reference,
            String status,
            String originCity,
            String destCity,
            Instant scheduledDeparture,
            Instant actualDeparture,
            Instant scheduledArrival,
            Instant actualArrival,
            Integer etaMinutes,
            boolean delayed,
            GeoPointResponse lastPosition,
            List<PublicEventResponse> events
    ) {
        static PublicTrackResponse from(TmsTrackingService.PublicTrackView v) {
            return new PublicTrackResponse(
                    v.shipmentNumber(), v.reference(), v.status(),
                    v.originCity(), v.destCity(),
                    v.scheduledDeparture(), v.actualDeparture(),
                    v.scheduledArrival(), v.actualArrival(),
                    v.etaMinutes(), v.delayed(),
                    GeoPointResponse.from(v.lastPosition()),
                    v.events().stream()
                            .map(e -> new PublicEventResponse(e.type(), e.message(), e.at()))
                            .toList());
        }
    }

    public record PublicEventResponse(String type, String message, Instant at) {
    }

    public record RequestResponse(
            UUID id,
            UUID organisationId,
            String number,
            TmsPriority priority,
            TmsRequestStatus status,
            String title,
            String notes,
            String reference,
            UUID logisticsRequestId,
            UUID originLocationId,
            UUID destLocationId,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            BigDecimal estimatedWeightKg,
            BigDecimal estimatedVolumeM3,
            int estimatedPackages,
            int palletCount,
            boolean hazmat,
            boolean temperatureControlled,
            String customerName,
            String contactName,
            String contactPhone,
            Instant requestedAt,
            Instant scheduledAt,
            Instant dueAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        static RequestResponse from(TmsTransportRequest r) {
            return new RequestResponse(
                    r.getId(), r.getOrganisationId(), r.getNumber(), r.getPriority(), r.getStatus(),
                    r.getTitle(), r.getNotes(), r.getReference(), r.getLogisticsRequestId(),
                    r.getOriginLocationId(), r.getDestLocationId(),
                    r.getModeId(), r.getServiceType(), r.getCargoDescription(),
                    r.getEstimatedWeightKg(), r.getEstimatedVolumeM3(), r.getEstimatedPackages(), r.getPalletCount(),
                    r.isHazmat(), r.isTemperatureControlled(),
                    r.getCustomerName(), r.getContactName(), r.getContactPhone(),
                    r.getRequestedAt(), r.getScheduledAt(), r.getDueAt(), r.getCreatedAt(), r.getUpdatedAt());
        }
    }

    public record CreateRequestBody(
            @NotNull UUID organisationId,
            TmsPriority priority,
            String title,
            String notes,
            String reference,
            UUID logisticsRequestId,
            UUID originLocationId,
            UUID destLocationId,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            BigDecimal estimatedWeightKg,
            BigDecimal estimatedVolumeM3,
            Integer estimatedPackages,
            Integer palletCount,
            Boolean hazmat,
            Boolean temperatureControlled,
            String customerName,
            String contactName,
            String contactPhone,
            Instant requestedAt,
            Instant scheduledAt,
            Instant dueAt
    ) {
    }

    public record UpdateRequestBody(
            TmsPriority priority,
            String title,
            String notes,
            String reference,
            UUID originLocationId,
            UUID destLocationId,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            BigDecimal estimatedWeightKg,
            BigDecimal estimatedVolumeM3,
            Integer estimatedPackages,
            Integer palletCount,
            Boolean hazmat,
            Boolean temperatureControlled,
            String customerName,
            String contactName,
            String contactPhone,
            Instant scheduledAt,
            Instant dueAt
    ) {
    }

    public record CancelRequest(String reason) {
    }

    public record ShipmentResponse(
            UUID id,
            UUID organisationId,
            String number,
            UUID requestId,
            UUID groupId,
            TmsShipmentStatus status,
            String title,
            String notes,
            UUID originLocationId,
            UUID destLocationId,
            BigDecimal weightKg,
            BigDecimal volumeM3,
            int packageCount,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            int palletCount,
            boolean hazmat,
            BigDecimal temperatureMinC,
            BigDecimal temperatureMaxC,
            String customerReference,
            String specialInstructions,
            Instant pickupWindowStart,
            Instant pickupWindowEnd,
            Instant deliveryWindowStart,
            Instant deliveryWindowEnd,
            BigDecimal declaredValue,
            Instant deliveredAt,
            Instant failedAt,
            String failReason,
            Instant createdAt,
            Instant updatedAt
    ) {
        static ShipmentResponse from(TmsShipment s) {
            return new ShipmentResponse(
                    s.getId(), s.getOrganisationId(), s.getNumber(), s.getRequestId(), s.getGroupId(),
                    s.getStatus(), s.getTitle(), s.getNotes(), s.getOriginLocationId(), s.getDestLocationId(),
                    s.getWeightKg(), s.getVolumeM3(), s.getPackageCount(),
                    s.getModeId(), s.getServiceType(), s.getCargoDescription(), s.getPalletCount(), s.isHazmat(),
                    s.getTemperatureMinC(), s.getTemperatureMaxC(), s.getCustomerReference(), s.getSpecialInstructions(),
                    s.getPickupWindowStart(), s.getPickupWindowEnd(),
                    s.getDeliveryWindowStart(), s.getDeliveryWindowEnd(), s.getDeclaredValue(),
                    s.getDeliveredAt(), s.getFailedAt(), s.getFailReason(),
                    s.getCreatedAt(), s.getUpdatedAt());
        }
    }

    public record CreateShipmentBody(
            @NotNull UUID organisationId,
            UUID requestId,
            String title,
            String notes,
            @NotNull UUID originLocationId,
            @NotNull UUID destLocationId,
            BigDecimal weightKg,
            BigDecimal volumeM3,
            Integer packageCount,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            Integer palletCount,
            Boolean hazmat,
            BigDecimal temperatureMinC,
            BigDecimal temperatureMaxC,
            String customerReference,
            String specialInstructions,
            Instant pickupWindowStart,
            Instant pickupWindowEnd,
            Instant deliveryWindowStart,
            Instant deliveryWindowEnd,
            BigDecimal declaredValue
    ) {
    }

    public record UpdateShipmentBody(
            String title,
            String notes,
            UUID originLocationId,
            UUID destLocationId,
            BigDecimal weightKg,
            BigDecimal volumeM3,
            Integer packageCount,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            Integer palletCount,
            Boolean hazmat,
            BigDecimal temperatureMinC,
            BigDecimal temperatureMaxC,
            String customerReference,
            String specialInstructions,
            Instant pickupWindowStart,
            Instant pickupWindowEnd,
            Instant deliveryWindowStart,
            Instant deliveryWindowEnd,
            BigDecimal declaredValue
    ) {
    }

    public record GroupResponse(
            UUID id,
            UUID organisationId,
            String code,
            String name,
            String notes,
            long shipmentCount,
            Instant createdAt,
            Instant updatedAt
    ) {
        static GroupResponse from(TmsShipmentGroup g) {
            return from(g, 0);
        }

        static GroupResponse from(TmsShipmentGroup g, long shipmentCount) {
            return new GroupResponse(
                    g.getId(), g.getOrganisationId(), g.getCode(), g.getName(),
                    g.getNotes(), shipmentCount, g.getCreatedAt(), g.getUpdatedAt());
        }
    }

    public record CreateGroupBody(@NotNull UUID organisationId, @NotBlank String name, String notes, String code) {
    }

    public record UpdateGroupBody(String name, String notes, String code) {
    }

    public record AssignGroupBody(@NotNull UUID groupId) {
    }

    public record TripStopResponse(
            UUID id,
            UUID tripId,
            int seqNo,
            UUID locationId,
            TmsStopType stopType,
            TmsStopStatus status,
            Instant plannedArrival,
            Instant actualArrival,
            Instant plannedDeparture,
            Instant actualDeparture,
            String notes
    ) {
        static TripStopResponse from(TmsTripStop s) {
            return new TripStopResponse(
                    s.getId(), s.getTripId(), s.getSeqNo(), s.getLocationId(), s.getStopType(), s.getStatus(),
                    s.getPlannedArrival(), s.getActualArrival(), s.getPlannedDeparture(), s.getActualDeparture(),
                    s.getNotes());
        }
    }

    public record TripResponse(
            UUID id,
            UUID organisationId,
            String number,
            TmsTripStatus status,
            String title,
            String notes,
            TmsPriority priority,
            TmsServiceType serviceType,
            String externalReference,
            UUID modeId,
            UUID vehicleId,
            UUID driverId,
            UUID originLocationId,
            UUID destLocationId,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            Instant actualDeparture,
            Instant actualArrival,
            Instant plannedLoadingAt,
            Instant plannedUnloadAt,
            BigDecimal distanceKm,
            Integer etaMinutes,
            BigDecimal odometerStartKm,
            BigDecimal odometerEndKm,
            BigDecimal actualDistanceKm,
            BigDecimal totalWeightKg,
            BigDecimal totalVolumeM3,
            BigDecimal estimatedCost,
            BigDecimal co2KgEstimated,
            String cancelReason,
            Instant cancelledAt,
            Instant completedAt,
            Instant createdAt,
            Instant updatedAt,
            List<TripStopResponse> stops,
            List<UUID> shipmentIds
    ) {
        static TripResponse from(TmsTrip t, List<TmsTripStop> stops, List<TmsTripShipment> links) {
            return new TripResponse(
                    t.getId(), t.getOrganisationId(), t.getNumber(), t.getStatus(), t.getTitle(), t.getNotes(),
                    t.getPriority(), t.getServiceType(), t.getExternalReference(),
                    t.getModeId(), t.getVehicleId(), t.getDriverId(), t.getOriginLocationId(), t.getDestLocationId(),
                    t.getScheduledDeparture(), t.getScheduledArrival(), t.getActualDeparture(), t.getActualArrival(),
                    t.getPlannedLoadingAt(), t.getPlannedUnloadAt(),
                    t.getDistanceKm(), t.getEtaMinutes(),
                    t.getOdometerStartKm(), t.getOdometerEndKm(), t.getActualDistanceKm(),
                    t.getTotalWeightKg(), t.getTotalVolumeM3(), t.getEstimatedCost(), t.getCo2KgEstimated(),
                    t.getCancelReason(), t.getCancelledAt(), t.getCompletedAt(),
                    t.getCreatedAt(), t.getUpdatedAt(),
                    stops.stream().map(TripStopResponse::from).toList(),
                    links.stream().map(TmsTripShipment::getShipmentId).toList()
            );
        }
    }

    public record TripStopInput(
            @NotNull UUID locationId,
            TmsStopType stopType,
            Instant plannedArrival,
            Instant plannedDeparture,
            String notes
    ) {
        StopInput toStopInput() {
            return new StopInput(locationId, stopType, plannedArrival, plannedDeparture, notes);
        }
    }

    public record CreateTripBody(
            @NotNull UUID organisationId,
            String title,
            String notes,
            TmsPriority priority,
            TmsServiceType serviceType,
            String externalReference,
            @NotNull UUID modeId,
            @NotNull UUID originLocationId,
            @NotNull UUID destLocationId,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            Instant plannedLoadingAt,
            Instant plannedUnloadAt,
            List<TripStopInput> stops
    ) {
    }

    public record UpdateTripBody(
            String title,
            String notes,
            TmsPriority priority,
            TmsServiceType serviceType,
            String externalReference,
            UUID modeId,
            UUID originLocationId,
            UUID destLocationId,
            Instant plannedLoadingAt,
            Instant plannedUnloadAt,
            BigDecimal odometerStartKm,
            BigDecimal odometerEndKm,
            BigDecimal actualDistanceKm,
            List<TripStopInput> stops
    ) {
    }

    public record ScheduleTripBody(Instant scheduledDeparture, Instant scheduledArrival) {
    }

    public record AssignTripBody(@NotNull UUID vehicleId, @NotNull UUID driverId) {
    }

    public record AdvanceTripBody(@NotNull TmsTripStatus status) {
    }

    public record AttachShipmentBody(@NotNull UUID shipmentId) {
    }

    public record DeliveryFailBody(String reason) {
    }

    public record UpdateStopBody(TmsStopStatus status) {
    }

    public record IncidentResponse(
            UUID id,
            UUID organisationId,
            String number,
            UUID tripId,
            String tripNumber,
            UUID shipmentId,
            String shipmentNumber,
            TmsIncidentCategory category,
            TmsIncidentSeverity severity,
            TmsIncidentStatus status,
            String title,
            String description,
            String locationNote,
            UUID reportedByUserId,
            UUID assigneeEmployeeId,
            Instant escalatedAt,
            String escalateReason,
            Instant resolvedAt,
            String resolutionNotes,
            Instant createdAt,
            Instant updatedAt
    ) {
        static IncidentResponse from(TmsIncident i) {
            return from(i, null, null);
        }

        static IncidentResponse from(TmsIncident i, String tripNumber, String shipmentNumber) {
            return new IncidentResponse(
                    i.getId(), i.getOrganisationId(), i.getNumber(),
                    i.getTripId(), tripNumber,
                    i.getShipmentId(), shipmentNumber,
                    i.getCategory(), i.getSeverity(), i.getStatus(),
                    i.getTitle(), i.getDescription(), i.getLocationNote(),
                    i.getReportedByUserId(), i.getAssigneeEmployeeId(),
                    i.getEscalatedAt(), i.getEscalateReason(),
                    i.getResolvedAt(), i.getResolutionNotes(),
                    i.getCreatedAt(), i.getUpdatedAt());
        }
    }

    public record IncidentCreateRequest(
            @NotNull UUID organisationId,
            UUID tripId,
            UUID shipmentId,
            TmsIncidentCategory category,
            TmsIncidentSeverity severity,
            @NotBlank String title,
            String description,
            String locationNote,
            UUID assigneeEmployeeId
    ) {
    }

    public record IncidentAssignRequest(@NotNull UUID employeeId) {
    }

    public record IncidentEscalateRequest(String reason) {
    }

    public record IncidentResolveRequest(String resolutionNotes) {
    }

    public record DashboardResponse(
            UUID organisationId,
            long draftRequests,
            long submittedRequests,
            long approvedRequests,
            long inProgressRequests,
            long readyShipments,
            long assignedShipments,
            long inTransitShipments,
            long plannedTrips,
            long activeTrips,
            long openIncidents
    ) {
        static DashboardResponse from(TmsDashboard d) {
            return new DashboardResponse(
                    d.organisationId(), d.draftRequests(), d.submittedRequests(), d.approvedRequests(),
                    d.inProgressRequests(), d.readyShipments(), d.assignedShipments(), d.inTransitShipments(),
                    d.plannedTrips(), d.activeTrips(), d.openIncidents());
        }
    }

    public record PlanBoardResponse(
            List<TripResponse> scheduled,
            List<TripResponse> unscheduled
    ) {
    }

    public record PlanBookingResponse(
            UUID tripId,
            String tripNumber,
            String title,
            TmsTripStatus status,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            BigDecimal totalWeightKg,
            BigDecimal totalVolumeM3,
            int totalPallets
    ) {
    }

    public record PlanResourceLaneResponse(
            UUID resourceId,
            String resourceType,
            String code,
            String label,
            String operationalStatus,
            List<PlanBookingResponse> bookings
    ) {
    }

    public record PlanResourcesResponse(
            List<PlanResourceLaneResponse> vehicles,
            List<PlanResourceLaneResponse> drivers
    ) {
    }

    public record CapacityVehicleResponse(
            UUID vehicleId,
            String code,
            String plateNumber,
            String operationalStatus,
            BigDecimal maxWeightKg,
            BigDecimal maxVolumeM3,
            int maxPallets,
            BigDecimal bookedWeightKg,
            BigDecimal bookedVolumeM3,
            int bookedPallets,
            int overlappingTrips,
            int weightUtilizationPct,
            int volumeUtilizationPct,
            int palletUtilizationPct
    ) {
    }

    public record CapacityHorizonResponse(
            Instant from,
            Instant to,
            List<CapacityVehicleResponse> vehicles
    ) {
    }

    public record PerformanceDayRow(
            String day,
            long tripsCompleted,
            long tripsCancelled,
            long deliveriesOk,
            long deliveriesFailed,
            long incidents
    ) {
    }

    public record PerformanceReportResponse(
            Instant from,
            Instant to,
            long tripsCompleted,
            long tripsCancelled,
            long tripsActive,
            long tripsScheduled,
            Double onTimeArrivalPct,
            Double deliveryOtifPct,
            Double avgDistanceKm,
            Double avgEtaMinutes,
            Double fleetUtilizationPct,
            long openIncidents,
            long escalatedIncidents,
            long criticalIncidents,
            List<PerformanceDayRow> daily
    ) {
    }

    public record HistoryEventResponse(
            UUID eventId,
            UUID tripId,
            String tripNumber,
            String tripTitle,
            TmsTripStatus tripStatus,
            UUID organisationId,
            String eventType,
            String message,
            UUID actorUserId,
            Instant createdAt
    ) {
        static HistoryEventResponse from(TmsHistoryRow row) {
            return new HistoryEventResponse(
                    row.eventId(), row.tripId(), row.tripNumber(), row.tripTitle(), row.tripStatus(),
                    row.organisationId(), row.eventType(), row.message(), row.actorUserId(), row.createdAt());
        }
    }

    public record TimelineEventResponse(
            UUID id,
            UUID tripId,
            String eventType,
            String message,
            UUID actorUserId,
            String metadataJson,
            Instant createdAt
    ) {
        static TimelineEventResponse from(TmsTripEvent e) {
            return new TimelineEventResponse(
                    e.getId(), e.getTripId(), e.getEventType(), e.getMessage(),
                    e.getActorUserId(), e.getMetadataJson(), e.getCreatedAt());
        }
    }
}