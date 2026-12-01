package com.company.application.tms;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;
import com.company.application.warehouse.WarehouseStatus;

@Service
public class TmsFleetService {

    private final TmsTransportModeRepository modeRepository;
    private final TmsLocationRepository locationRepository;
    private final TmsVehicleRepository vehicleRepository;
    private final TmsVehicleDocumentRepository vehicleDocumentRepository;
    private final TmsDriverDocumentRepository driverDocumentRepository;
    private final TmsDriverShiftRepository driverShiftRepository;
    private final TmsTripRepository tripRepository;
    private final TmsDriverRepository driverRepository;
    private final EmployeeRepository employeeRepository;
    private final WarehouseRepository warehouseRepository;

    public TmsFleetService(
            TmsTransportModeRepository modeRepository,
            TmsLocationRepository locationRepository,
            TmsVehicleRepository vehicleRepository,
            TmsVehicleDocumentRepository vehicleDocumentRepository,
            TmsDriverDocumentRepository driverDocumentRepository,
            TmsDriverShiftRepository driverShiftRepository,
            TmsTripRepository tripRepository,
            TmsDriverRepository driverRepository,
            EmployeeRepository employeeRepository,
            WarehouseRepository warehouseRepository
    ) {
        this.modeRepository = modeRepository;
        this.locationRepository = locationRepository;
        this.vehicleRepository = vehicleRepository;
        this.vehicleDocumentRepository = vehicleDocumentRepository;
        this.driverDocumentRepository = driverDocumentRepository;
        this.driverShiftRepository = driverShiftRepository;
        this.tripRepository = tripRepository;
        this.driverRepository = driverRepository;
        this.employeeRepository = employeeRepository;
        this.warehouseRepository = warehouseRepository;
    }

    public static boolean isAvailableForAssignment(TmsVehicle vehicle) {
        if (vehicle == null || !vehicle.isActive()) {
            return false;
        }
        TmsVehicleOpsStatus status = vehicle.getOperationalStatus();
        return status == TmsVehicleOpsStatus.AVAILABLE || status == TmsVehicleOpsStatus.IN_USE;
    }

    public static boolean isAvailableForAssignment(TmsDriver driver) {
        if (driver == null || !driver.isActive()) {
            return false;
        }
        TmsDriverOpsStatus status = driver.getOperationalStatus();
        if (status != TmsDriverOpsStatus.AVAILABLE && status != TmsDriverOpsStatus.ON_TRIP) {
            return false;
        }
        LocalDate today = LocalDate.now();
        if (driver.getLicenseExpiry() != null && driver.getLicenseExpiry().isBefore(today)) {
            return false;
        }
        if (driver.getMedicalExpiry() != null && driver.getMedicalExpiry().isBefore(today)) {
            return false;
        }
        return true;
    }

    public void assertAssignable(TmsVehicle vehicle) {
        if (!vehicle.isActive()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle is inactive");
        }
        if (vehicle.getOperationalStatus() == TmsVehicleOpsStatus.MAINTENANCE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle is in maintenance");
        }
        if (vehicle.getOperationalStatus() == TmsVehicleOpsStatus.OUT_OF_SERVICE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle is out of service");
        }
        LocalDate today = LocalDate.now();
        if (vehicle.getInsuranceExpiry() != null && vehicle.getInsuranceExpiry().isBefore(today)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle insurance has expired");
        }
        if (vehicle.getTechnicalInspectionExpiry() != null
                && vehicle.getTechnicalInspectionExpiry().isBefore(today)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Vehicle technical inspection has expired");
        }
        if (vehicle.getRegistrationExpiry() != null && vehicle.getRegistrationExpiry().isBefore(today)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle registration has expired");
        }
    }

    public void assertAssignable(TmsDriver driver) {
        if (!driver.isActive()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver is inactive");
        }
        if (driver.getOperationalStatus() == TmsDriverOpsStatus.OFF_DUTY) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver is off duty");
        }
        if (driver.getOperationalStatus() == TmsDriverOpsStatus.SUSPENDED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver is suspended");
        }
        if (driver.getOperationalStatus() == TmsDriverOpsStatus.OUT_OF_SERVICE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver is out of service");
        }
        LocalDate today = LocalDate.now();
        if (driver.getLicenseExpiry() != null && driver.getLicenseExpiry().isBefore(today)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver license has expired");
        }
        if (driver.getMedicalExpiry() != null && driver.getMedicalExpiry().isBefore(today)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver medical certificate has expired");
        }
    }

  @Transactional(readOnly = true)
    public List<TmsTransportMode> searchModes(UUID organisationId, boolean activeOnly, String q) {
        return modeRepository.search(organisationId, activeOnly, normalizeQ(q));
    }

    @Transactional(readOnly = true)
    public TmsTransportMode getMode(UUID id) {
        return modeRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transport mode not found"));
    }

    @Transactional
    public TmsTransportMode createMode(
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
            Integer defaultLoadMinutes,
            Integer defaultUnloadMinutes,
            BigDecimal transitBufferPct,
            Boolean requiresDriver,
            Boolean requiresVehicle,
            Boolean hazmatAllowed,
            Boolean refrigeratedCapable,
            String notes,
            boolean active
    ) {
        requireOrg(organisationId);
        String n = requireName(name);
        String c = (code == null || code.isBlank())
                ? nextModeCode(organisationId)
                : requireCode(code);
        if (modeRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(organisationId, c)
                || modeRepository.existsByCodeIgnoreCaseAndDeletedAtIsNullAndOrganisationIdIsNull(c)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Mode code already exists");
        }
        BigDecimal speed = requirePositiveSpeed(avgSpeedKmh == null ? new BigDecimal("50") : avgSpeedKmh, "avgSpeedKmh");
        if (maxSpeedKmh != null) {
            requirePositiveSpeed(maxSpeedKmh, "maxSpeedKmh");
            if (maxSpeedKmh.compareTo(speed) < 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "maxSpeedKmh must be >= avgSpeedKmh");
            }
        }
        TmsTransportMode mode = new TmsTransportMode();
        mode.setOrganisationId(organisationId);
        mode.setCode(c);
        mode.setName(n);
        mode.setDescription(blankToEmpty(description));
        mode.setCategory(category == null ? TmsModeCategory.LAND : category);
        mode.setAvgSpeedKmh(speed);
        mode.setMaxSpeedKmh(maxSpeedKmh);
        mode.setCostPerKm(nonNegative(costPerKm, "costPerKm"));
        mode.setCostPerHour(nonNegative(costPerHour, "costPerHour"));
        mode.setCo2GPerKm(nonNegative(co2GPerKm, "co2GPerKm"));
        mode.setDefaultLoadMinutes(nonNegativeInt(defaultLoadMinutes, 30));
        mode.setDefaultUnloadMinutes(nonNegativeInt(defaultUnloadMinutes, 30));
        mode.setTransitBufferPct(nonNegative(transitBufferPct == null ? new BigDecimal("10") : transitBufferPct, "transitBufferPct"));
        mode.setRequiresDriver(requiresDriver == null || requiresDriver);
        mode.setRequiresVehicle(requiresVehicle == null || requiresVehicle);
        mode.setHazmatAllowed(Boolean.TRUE.equals(hazmatAllowed));
        mode.setRefrigeratedCapable(Boolean.TRUE.equals(refrigeratedCapable));
        mode.setSystemMode(false);
        mode.setNotes(blankToEmpty(notes));
        mode.setActive(active);
        return modeRepository.save(mode);
    }

    @Transactional
    public TmsTransportMode updateMode(
            UUID id,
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
        TmsTransportMode mode = getMode(id);
        if (code != null && !mode.isSystemMode()) {
            String c = requireCode(code);
            boolean clash = mode.getOrganisationId() == null
                    ? modeRepository.existsByCodeIgnoreCaseAndDeletedAtIsNullAndOrganisationIdIsNull(c)
                    : modeRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(mode.getOrganisationId(), c);
            if (clash && !c.equalsIgnoreCase(mode.getCode())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Mode code already exists");
            }
            mode.setCode(c);
        }
        if (name != null) {
            mode.setName(requireName(name));
        }
        if (description != null) {
            mode.setDescription(blankToEmpty(description));
        }
        if (category != null) {
            mode.setCategory(category);
        }
        if (avgSpeedKmh != null) {
            mode.setAvgSpeedKmh(requirePositiveSpeed(avgSpeedKmh, "avgSpeedKmh"));
        }
        if (maxSpeedKmh != null) {
            requirePositiveSpeed(maxSpeedKmh, "maxSpeedKmh");
            BigDecimal avg = mode.getAvgSpeedKmh();
            if (avg != null && maxSpeedKmh.compareTo(avg) < 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "maxSpeedKmh must be >= avgSpeedKmh");
            }
            mode.setMaxSpeedKmh(maxSpeedKmh);
        }
        if (costPerKm != null) {
            mode.setCostPerKm(nonNegative(costPerKm, "costPerKm"));
        }
        if (costPerHour != null) {
            mode.setCostPerHour(nonNegative(costPerHour, "costPerHour"));
        }
        if (co2GPerKm != null) {
            mode.setCo2GPerKm(nonNegative(co2GPerKm, "co2GPerKm"));
        }
        if (defaultLoadMinutes != null) {
            mode.setDefaultLoadMinutes(nonNegativeInt(defaultLoadMinutes, 0));
        }
        if (defaultUnloadMinutes != null) {
            mode.setDefaultUnloadMinutes(nonNegativeInt(defaultUnloadMinutes, 0));
        }
        if (transitBufferPct != null) {
            mode.setTransitBufferPct(nonNegative(transitBufferPct, "transitBufferPct"));
        }
        if (requiresDriver != null) {
            mode.setRequiresDriver(requiresDriver);
        }
        if (requiresVehicle != null) {
            mode.setRequiresVehicle(requiresVehicle);
        }
        if (hazmatAllowed != null) {
            mode.setHazmatAllowed(hazmatAllowed);
        }
        if (refrigeratedCapable != null) {
            mode.setRefrigeratedCapable(refrigeratedCapable);
        }
        if (notes != null) {
            mode.setNotes(blankToEmpty(notes));
        }
        if (active != null) {
            mode.setActive(active);
        }
        return modeRepository.save(mode);
    }

    @Transactional
    public void softDeleteMode(UUID id) {
        TmsTransportMode mode = getMode(id);
        if (mode.isSystemMode()) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "System transport modes cannot be deleted — deactivate instead");
        }
        mode.setActive(false);
        mode.setDeletedAt(Instant.now());
        modeRepository.save(mode);
    }

    private String nextModeCode(UUID organisationId) {
        long next = modeRepository.findMaxModSequence(organisationId) + 1;
        return "MOD-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static BigDecimal requirePositiveSpeed(BigDecimal value, String field) {
        if (value == null || value.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be > 0");
        }
        return value;
    }

    private static BigDecimal nonNegative(BigDecimal value, String field) {
        BigDecimal v = value == null ? BigDecimal.ZERO : value;
        if (v.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
        return v;
    }

    private static int nonNegativeInt(Integer value, int fallback) {
        int v = value == null ? fallback : value;
        if (v < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "minutes must be >= 0");
        }
        return v;
    }

    @Transactional(readOnly = true)
    public List<TmsLocation> searchLocations(
            UUID organisationId,
            boolean activeOnly,
            TmsLocationType locationType,
            String q
    ) {
        requireOrg(organisationId);
        return locationRepository.search(organisationId, activeOnly, locationType, normalizeQ(q));
    }

    @Transactional(readOnly = true)
    public TmsLocation getLocation(UUID id) {
        return locationRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Location not found"));
    }

    @Transactional
    public TmsLocation createLocation(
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
            String notes
    ) {
        requireOrg(organisationId);
        String c = (code == null || code.isBlank()) ? nextLocationCode(organisationId) : requireCode(code);
        if (locationRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(organisationId, c)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Location code already exists");
        }
        TmsLocation loc = new TmsLocation();
        loc.setOrganisationId(organisationId);
        loc.setCode(c);
        loc.setName(requireName(name));
        loc.setLocationType(locationType == null ? TmsLocationType.SITE : locationType);
        loc.setAddress(blankToEmpty(address));
        loc.setCity(blankToEmpty(city));
        loc.setCountry(blankToEmpty(country));
        loc.setLatitude(latitude);
        loc.setLongitude(longitude);
        loc.setWarehouseId(warehouseId);
        loc.setActive(active);
        loc.setNotes(blankToEmpty(notes));
        return locationRepository.save(loc);
    }

    @Transactional
    public List<TmsLocation> importWarehousesAsLocations(UUID organisationId) {
        requireOrg(organisationId);
        List<Warehouse> warehouses = warehouseRepository
                .search(null, WarehouseStatus.ACTIVE, org.springframework.data.domain.Pageable.unpaged())
                .getContent()
                .stream()
                .filter(w -> organisationId.equals(w.getOrganisationId()))
                .toList();
        List<TmsLocation> created = new java.util.ArrayList<>();
        for (Warehouse wh : warehouses) {
            if (locationRepository.existsByOrganisationIdAndWarehouseIdAndDeletedAtIsNull(organisationId, wh.getId())) {
                continue;
            }
            String address = blankToEmpty(wh.getAddressLine1());
            if (wh.getAddressLine2() != null && !wh.getAddressLine2().isBlank()) {
                address = address.isEmpty()
                        ? wh.getAddressLine2().trim()
                        : address + ", " + wh.getAddressLine2().trim();
            }
            created.add(createLocation(
                    organisationId,
                    null,
                    wh.getName(),
                    TmsLocationType.WAREHOUSE,
                    address,
                    blankToEmpty(wh.getCity()),
                    blankToEmpty(wh.getCountryCode()),
                    wh.getLatitude(),
                    wh.getLongitude(),
                    wh.getId(),
                    true,
                    "Imported from warehouse " + wh.getCode()
            ));
        }
        return created;
    }

    private String nextLocationCode(UUID organisationId) {
        long next = locationRepository.findMaxLocSequence(organisationId) + 1;
        return "LOC-" + String.format(Locale.ROOT, "%05d", next);
    }

    @Transactional
    public TmsLocation updateLocation(
            UUID id,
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
        TmsLocation loc = getLocation(id);
        if (code != null) {
            String c = requireCode(code);
            if (locationRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
                    loc.getOrganisationId(), c, loc.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Location code already exists");
            }
            loc.setCode(c);
        }
        if (name != null) {
            loc.setName(requireName(name));
        }
        if (locationType != null) {
            loc.setLocationType(locationType);
        }
        if (address != null) {
            loc.setAddress(blankToEmpty(address));
        }
        if (city != null) {
            loc.setCity(blankToEmpty(city));
        }
        if (country != null) {
            loc.setCountry(blankToEmpty(country));
        }
        if (latitude != null) {
            loc.setLatitude(latitude);
        }
        if (longitude != null) {
            loc.setLongitude(longitude);
        }
        if (warehouseId != null) {
            loc.setWarehouseId(warehouseId);
        }
        if (active != null) {
            loc.setActive(active);
        }
        if (notes != null) {
            loc.setNotes(blankToEmpty(notes));
        }
        return locationRepository.save(loc);
    }

    @Transactional
    public void softDeleteLocation(UUID id) {
        TmsLocation loc = getLocation(id);
        loc.setActive(false);
        loc.setDeletedAt(Instant.now());
        locationRepository.save(loc);
    }

    @Transactional(readOnly = true)
    public List<TmsVehicle> searchVehicles(UUID organisationId, boolean activeOnly, UUID modeId, String q) {
        requireOrg(organisationId);
        return vehicleRepository.search(organisationId, activeOnly, modeId, normalizeQ(q));
    }

    @Transactional(readOnly = true)
    public TmsVehicle getVehicle(UUID id) {
        return vehicleRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found"));
    }

    @Transactional
    public TmsVehicle createVehicle(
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
            boolean active,
            String notes
    ) {
        requireOrg(organisationId);
        getMode(modeId);
        if (homeLocationId != null) {
            getLocation(homeLocationId);
        }
        String plate = requirePlate(plateNumber);
        String c = (code == null || code.isBlank()) ? nextVehicleCode(organisationId) : requireCode(code);
        if (vehicleRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(organisationId, c)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle code already exists");
        }
        if (vehicleRepository.existsByOrganisationIdAndPlateNumberIgnoreCaseAndDeletedAtIsNull(organisationId, plate)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Plate number already exists");
        }
        TmsVehicleType type = vehicleType == null ? TmsVehicleType.TRUCK : vehicleType;
        TmsVehicle vehicle = new TmsVehicle();
        vehicle.setOrganisationId(organisationId);
        vehicle.setCode(c);
        vehicle.setPlateNumber(plate);
        vehicle.setName(resolveVehicleName(name, type, plate));
        vehicle.setModeId(modeId);
        vehicle.setVehicleType(type);
        vehicle.setMake(blankToEmpty(make));
        vehicle.setModel(blankToEmpty(model));
        vehicle.setModelYear(modelYear);
        vehicle.setVin(blankToEmpty(vin).toUpperCase(Locale.ROOT));
        vehicle.setColor(blankToEmpty(color));
        vehicle.setMaxWeightKg(nonNegative(maxWeightKg, "maxWeightKg"));
        vehicle.setMaxVolumeM3(nonNegative(maxVolumeM3, "maxVolumeM3"));
        vehicle.setMaxPallets(nonNegativeInt(maxPallets, 0));
        vehicle.setLengthM(nonNegative(lengthM, "lengthM"));
        vehicle.setWidthM(nonNegative(widthM, "widthM"));
        vehicle.setHeightM(nonNegative(heightM, "heightM"));
        vehicle.setFuelType(fuelType == null ? TmsFuelType.DIESEL : fuelType);
        vehicle.setFuelCapacityL(nonNegative(fuelCapacityL, "fuelCapacityL"));
        vehicle.setOdometerKm(nonNegative(odometerKm, "odometerKm"));
        vehicle.setOperationalStatus(operationalStatus == null ? TmsVehicleOpsStatus.AVAILABLE : operationalStatus);
        vehicle.setHomeLocationId(homeLocationId);
        vehicle.setInsuranceExpiry(insuranceExpiry);
        vehicle.setRegistrationExpiry(registrationExpiry);
        vehicle.setTechnicalInspectionExpiry(technicalInspectionExpiry);
        vehicle.setLastServiceAt(lastServiceAt);
        vehicle.setNextServiceAt(nextServiceAt);
        vehicle.setGpsDeviceId(blankToEmpty(gpsDeviceId));
        vehicle.setGpsProvider(resolveGpsProvider(gpsProvider, vehicle.getGpsDeviceId()));
        vehicle.setActive(active);
        vehicle.setNotes(blankToEmpty(notes));
        return vehicleRepository.save(vehicle);
    }

    @Transactional
    public TmsVehicle updateVehicle(
            UUID id,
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
        TmsVehicle vehicle = getVehicle(id);
        if (modeId != null) {
            getMode(modeId);
            vehicle.setModeId(modeId);
        }
        if (homeLocationId != null) {
            getLocation(homeLocationId);
            vehicle.setHomeLocationId(homeLocationId);
        }
        if (code != null) {
            String c = requireCode(code);
            if (vehicleRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
                    vehicle.getOrganisationId(), c, vehicle.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle code already exists");
            }
            vehicle.setCode(c);
        }
        if (plateNumber != null) {
            String plate = requirePlate(plateNumber);
            if (vehicleRepository.existsByOrganisationIdAndPlateNumberIgnoreCaseAndDeletedAtIsNullAndIdNot(
                    vehicle.getOrganisationId(), plate, vehicle.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Plate number already exists");
            }
            vehicle.setPlateNumber(plate);
        }
        if (name != null) {
            vehicle.setName(blankToEmpty(name));
        }
        if (vehicleType != null) {
            vehicle.setVehicleType(vehicleType);
        }
        if (make != null) {
            vehicle.setMake(blankToEmpty(make));
        }
        if (model != null) {
            vehicle.setModel(blankToEmpty(model));
        }
        if (modelYear != null) {
            vehicle.setModelYear(modelYear);
        }
        if (vin != null) {
            vehicle.setVin(blankToEmpty(vin).toUpperCase(Locale.ROOT));
        }
        if (color != null) {
            vehicle.setColor(blankToEmpty(color));
        }
        if (maxWeightKg != null) {
            vehicle.setMaxWeightKg(nonNegative(maxWeightKg, "maxWeightKg"));
        }
        if (maxVolumeM3 != null) {
            vehicle.setMaxVolumeM3(nonNegative(maxVolumeM3, "maxVolumeM3"));
        }
        if (maxPallets != null) {
            vehicle.setMaxPallets(nonNegativeInt(maxPallets, 0));
        }
        if (lengthM != null) {
            vehicle.setLengthM(nonNegative(lengthM, "lengthM"));
        }
        if (widthM != null) {
            vehicle.setWidthM(nonNegative(widthM, "widthM"));
        }
        if (heightM != null) {
            vehicle.setHeightM(nonNegative(heightM, "heightM"));
        }
        if (fuelType != null) {
            vehicle.setFuelType(fuelType);
        }
        if (fuelCapacityL != null) {
            vehicle.setFuelCapacityL(nonNegative(fuelCapacityL, "fuelCapacityL"));
        }
        if (odometerKm != null) {
            vehicle.setOdometerKm(nonNegative(odometerKm, "odometerKm"));
        }
        if (operationalStatus != null) {
            vehicle.setOperationalStatus(operationalStatus);
        }
        if (insuranceExpiry != null) {
            vehicle.setInsuranceExpiry(insuranceExpiry);
        }
        if (registrationExpiry != null) {
            vehicle.setRegistrationExpiry(registrationExpiry);
        }
        if (technicalInspectionExpiry != null) {
            vehicle.setTechnicalInspectionExpiry(technicalInspectionExpiry);
        }
        if (lastServiceAt != null) {
            vehicle.setLastServiceAt(lastServiceAt);
        }
        if (nextServiceAt != null) {
            vehicle.setNextServiceAt(nextServiceAt);
        }
        if (gpsDeviceId != null) {
            vehicle.setGpsDeviceId(blankToEmpty(gpsDeviceId));
        }
        if (gpsProvider != null || gpsDeviceId != null) {
            vehicle.setGpsProvider(resolveGpsProvider(
                    gpsProvider != null ? gpsProvider : vehicle.getGpsProvider(),
                    vehicle.getGpsDeviceId()));
        }
        if (active != null) {
            vehicle.setActive(active);
        }
        if (notes != null) {
            vehicle.setNotes(blankToEmpty(notes));
        }
        return vehicleRepository.save(vehicle);
    }

    private String nextVehicleCode(UUID organisationId) {
        long next = vehicleRepository.findMaxVehSequence(organisationId) + 1;
        return "VEH-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static String resolveVehicleName(String name, TmsVehicleType type, String plate) {
        if (name != null && !name.isBlank()) {
            return name.trim();
        }
        return type.name().charAt(0) + type.name().substring(1).toLowerCase(Locale.ROOT) + " · " + plate;
    }

    @Transactional
    public void softDeleteVehicle(UUID id) {
        TmsVehicle vehicle = getVehicle(id);
        vehicle.setActive(false);
        vehicle.setDeletedAt(Instant.now());
        vehicleRepository.save(vehicle);
    }

    @Transactional(readOnly = true)
    public List<TmsVehicleDocument> listVehicleDocuments(UUID vehicleId) {
        getVehicle(vehicleId);
        return vehicleDocumentRepository.findByVehicleIdAndDeletedAtIsNullOrderByCreatedAtDesc(vehicleId);
    }

    @Transactional(readOnly = true)
    public TmsVehicleDocument getVehicleDocument(UUID id) {
        return vehicleDocumentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle document not found"));
    }

    @Transactional
    public TmsVehicleDocument createVehicleDocument(
            UUID vehicleId,
            TmsVehicleDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
        TmsVehicle vehicle = getVehicle(vehicleId);
        TmsVehicleDocument doc = new TmsVehicleDocument();
        doc.setOrganisationId(vehicle.getOrganisationId());
        doc.setVehicleId(vehicleId);
        doc.setDocType(docType == null ? TmsVehicleDocType.OTHER : docType);
        doc.setTitle(blankToEmpty(title));
        doc.setDocumentNumber(blankToEmpty(documentNumber));
        doc.setIssuedOn(issuedOn);
        doc.setExpiresOn(expiresOn);
        doc.setFileId(fileId);
        doc.setNotes(blankToEmpty(notes));
        TmsVehicleDocument saved = vehicleDocumentRepository.save(doc);
        syncComplianceFromDocument(vehicle, saved);
        return saved;
    }

    @Transactional
    public TmsVehicleDocument updateVehicleDocument(
            UUID id,
            TmsVehicleDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
        TmsVehicleDocument doc = getVehicleDocument(id);
        TmsVehicle vehicle = getVehicle(doc.getVehicleId());
        if (docType != null) {
            doc.setDocType(docType);
        }
        if (title != null) {
            doc.setTitle(blankToEmpty(title));
        }
        if (documentNumber != null) {
            doc.setDocumentNumber(blankToEmpty(documentNumber));
        }
        if (issuedOn != null) {
            doc.setIssuedOn(issuedOn);
        }
        if (expiresOn != null) {
            doc.setExpiresOn(expiresOn);
        }
        if (fileId != null) {
            doc.setFileId(fileId);
        }
        if (notes != null) {
            doc.setNotes(blankToEmpty(notes));
        }
        TmsVehicleDocument saved = vehicleDocumentRepository.save(doc);
        syncComplianceFromDocument(vehicle, saved);
        return saved;
    }

    @Transactional
    public void softDeleteVehicleDocument(UUID id) {
        TmsVehicleDocument doc = getVehicleDocument(id);
        doc.setDeletedAt(Instant.now());
        vehicleDocumentRepository.save(doc);
    }

    @Transactional(readOnly = true)
    public List<TmsTrip> listVehicleAssignments(UUID vehicleId) {
        getVehicle(vehicleId);
        return tripRepository.findByVehicleIdAndDeletedAtIsNullOrderByScheduledDepartureDesc(vehicleId);
    }

    private void syncComplianceFromDocument(TmsVehicle vehicle, TmsVehicleDocument doc) {
        if (doc.getExpiresOn() == null) {
            return;
        }
        boolean dirty = false;
        if (doc.getDocType() == TmsVehicleDocType.INSURANCE) {
            if (vehicle.getInsuranceExpiry() == null
                    || doc.getExpiresOn().isAfter(vehicle.getInsuranceExpiry())) {
                vehicle.setInsuranceExpiry(doc.getExpiresOn());
                dirty = true;
            }
        } else if (doc.getDocType() == TmsVehicleDocType.REGISTRATION) {
            if (vehicle.getRegistrationExpiry() == null
                    || doc.getExpiresOn().isAfter(vehicle.getRegistrationExpiry())) {
                vehicle.setRegistrationExpiry(doc.getExpiresOn());
                dirty = true;
            }
        } else if (doc.getDocType() == TmsVehicleDocType.TECHNICAL_INSPECTION) {
            if (vehicle.getTechnicalInspectionExpiry() == null
                    || doc.getExpiresOn().isAfter(vehicle.getTechnicalInspectionExpiry())) {
                vehicle.setTechnicalInspectionExpiry(doc.getExpiresOn());
                dirty = true;
            }
        }
        if (dirty) {
            vehicleRepository.save(vehicle);
        }
    }

    @Transactional(readOnly = true)
    public List<TmsDriver> searchDrivers(UUID organisationId, boolean activeOnly, String q) {
        requireOrg(organisationId);
        String nq = normalizeQ(q);
        if (nq == null) {
            return driverRepository.listAll(organisationId, activeOnly);
        }
        List<TmsDriver> byDriverFields = driverRepository.search(organisationId, activeOnly, nq);
        List<TmsDriver> all = driverRepository.listAll(organisationId, activeOnly);
        java.util.LinkedHashMap<UUID, TmsDriver> merged = new java.util.LinkedHashMap<>();
        for (TmsDriver d : byDriverFields) {
            merged.put(d.getId(), d);
        }
        java.util.Set<UUID> employeeIds = all.stream().map(TmsDriver::getEmployeeId).collect(java.util.stream.Collectors.toSet());
        java.util.Map<UUID, com.company.application.hr.Employee> employees = loadEmployees(employeeIds);
        String needle = nq.toLowerCase(Locale.ROOT);
        for (TmsDriver d : all) {
            if (merged.containsKey(d.getId())) {
                continue;
            }
            var emp = employees.get(d.getEmployeeId());
            if (emp != null && employeeMatches(emp, needle)) {
                merged.put(d.getId(), d);
            }
        }
        return merged.values().stream()
                .sorted(java.util.Comparator.comparing(TmsDriver::getCode, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional(readOnly = true)
    public TmsDriver getDriver(UUID id) {
        return driverRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Driver not found"));
    }

    @Transactional(readOnly = true)
    public com.company.application.tms.web.TmsDtos.DriverResponse toDriverResponse(TmsDriver driver) {
        var emp = employeeRepository.findByIdAndDeletedAtIsNull(driver.getEmployeeId()).orElse(null);
        return buildDriverResponse(driver, emp);
    }

    @Transactional(readOnly = true)
    public List<com.company.application.tms.web.TmsDtos.DriverResponse> toDriverResponses(List<TmsDriver> drivers) {
        java.util.Set<UUID> ids = drivers.stream().map(TmsDriver::getEmployeeId).collect(java.util.stream.Collectors.toSet());
        java.util.Map<UUID, com.company.application.hr.Employee> employees = loadEmployees(ids);
        return drivers.stream()
                .map(d -> buildDriverResponse(d, employees.get(d.getEmployeeId())))
                .toList();
    }

    @Transactional
    public TmsDriver createDriver(
            UUID organisationId,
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
            boolean active,
            String notes
    ) {
        requireOrg(organisationId);
        if (employeeId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "employeeId is required");
        }
        requireActiveEmployee(employeeId);
        if (driverRepository.existsByEmployeeIdAndDeletedAtIsNull(employeeId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee is already registered as a driver");
        }
        if (homeLocationId != null) {
            getLocation(homeLocationId);
        }
        String c = (code == null || code.isBlank()) ? nextDriverCode(organisationId) : requireCode(code);
        if (driverRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(organisationId, c)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver code already exists");
        }
        TmsDriver driver = new TmsDriver();
        driver.setOrganisationId(organisationId);
        driver.setCode(c);
        driver.setEmployeeId(employeeId);
        driver.setLicenseNo(blankToEmpty(licenseNo).toUpperCase(Locale.ROOT));
        driver.setLicenseClass(licenseClass == null ? TmsLicenseClass.C : licenseClass);
        driver.setLicenseExpiry(licenseExpiry);
        driver.setMedicalExpiry(medicalExpiry);
        driver.setHomeLocationId(homeLocationId);
        driver.setMaxDailyHours(nonNegative(maxDailyHours == null ? new BigDecimal("9") : maxDailyHours, "maxDailyHours"));
        driver.setMaxWeeklyHours(nonNegative(maxWeeklyHours == null ? new BigDecimal("56") : maxWeeklyHours, "maxWeeklyHours"));
        driver.setRestHoursMin(nonNegative(restHoursMin == null ? new BigDecimal("11") : restHoursMin, "restHoursMin"));
        driver.setOperationalStatus(operationalStatus == null ? TmsDriverOpsStatus.AVAILABLE : operationalStatus);
        driver.setActive(active);
        driver.setNotes(blankToEmpty(notes));
        return driverRepository.save(driver);
    }

    @Transactional
    public TmsDriver updateDriver(
            UUID id,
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
        TmsDriver driver = getDriver(id);
        if (homeLocationId != null) {
            getLocation(homeLocationId);
            driver.setHomeLocationId(homeLocationId);
        }
        if (code != null) {
            String c = requireCode(code);
            if (driverRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
                    driver.getOrganisationId(), c, driver.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Driver code already exists");
            }
            driver.setCode(c);
        }
        if (employeeId != null) {
            requireActiveEmployee(employeeId);
            if (driverRepository.existsByEmployeeIdAndDeletedAtIsNullAndIdNot(employeeId, driver.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee is already registered as a driver");
            }
            driver.setEmployeeId(employeeId);
        }
        if (licenseNo != null) {
            driver.setLicenseNo(blankToEmpty(licenseNo).toUpperCase(Locale.ROOT));
        }
        if (licenseClass != null) {
            driver.setLicenseClass(licenseClass);
        }
        if (licenseExpiry != null) {
            driver.setLicenseExpiry(licenseExpiry);
        }
        if (medicalExpiry != null) {
            driver.setMedicalExpiry(medicalExpiry);
        }
        if (maxDailyHours != null) {
            driver.setMaxDailyHours(nonNegative(maxDailyHours, "maxDailyHours"));
        }
        if (maxWeeklyHours != null) {
            driver.setMaxWeeklyHours(nonNegative(maxWeeklyHours, "maxWeeklyHours"));
        }
        if (restHoursMin != null) {
            driver.setRestHoursMin(nonNegative(restHoursMin, "restHoursMin"));
        }
        if (operationalStatus != null) {
            driver.setOperationalStatus(operationalStatus);
        }
        if (active != null) {
            driver.setActive(active);
        }
        if (notes != null) {
            driver.setNotes(blankToEmpty(notes));
        }
        return driverRepository.save(driver);
    }

    private String nextDriverCode(UUID organisationId) {
        long next = driverRepository.findMaxDrvSequence(organisationId) + 1;
        return "DRV-" + String.format(Locale.ROOT, "%05d", next);
    }

    private com.company.application.hr.Employee requireActiveEmployee(UUID employeeId) {
        return employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                .filter(e -> e.getEmploymentStatus() == EmploymentStatus.ACTIVE)
                .orElseThrow(() -> new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee must be active"));
    }

    private java.util.Map<UUID, com.company.application.hr.Employee> loadEmployees(java.util.Set<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return java.util.Map.of();
        }
        java.util.Map<UUID, com.company.application.hr.Employee> map = new java.util.HashMap<>();
        for (var emp : employeeRepository.findAllById(ids)) {
            if (emp.getDeletedAt() == null) {
                map.put(emp.getId(), emp);
            }
        }
        return map;
    }

    private static boolean employeeMatches(com.company.application.hr.Employee emp, String needle) {
        String full = ((emp.getFirstName() == null ? "" : emp.getFirstName()) + " "
                + (emp.getLastName() == null ? "" : emp.getLastName())).toLowerCase(Locale.ROOT);
        return full.contains(needle)
                || (emp.getEmail() != null && emp.getEmail().toLowerCase(Locale.ROOT).contains(needle))
                || (emp.getPhone() != null && emp.getPhone().toLowerCase(Locale.ROOT).contains(needle))
                || (emp.getMobile() != null && emp.getMobile().toLowerCase(Locale.ROOT).contains(needle))
                || (emp.getEmployeeNumber() != null && emp.getEmployeeNumber().toLowerCase(Locale.ROOT).contains(needle));
    }

    private static com.company.application.tms.web.TmsDtos.DriverResponse buildDriverResponse(
            TmsDriver d,
            com.company.application.hr.Employee emp
    ) {
        String fullName = emp == null
                ? "Unknown employee"
                : (emp.getFirstName() + " " + emp.getLastName()).trim();
        String phone = emp == null ? "" : (emp.getPhone() != null && !emp.getPhone().isBlank()
                ? emp.getPhone()
                : (emp.getMobile() == null ? "" : emp.getMobile()));
        return new com.company.application.tms.web.TmsDtos.DriverResponse(
                d.getId(),
                d.getOrganisationId(),
                d.getCode(),
                d.getEmployeeId(),
                emp == null ? null : emp.getEmployeeNumber(),
                fullName,
                emp == null ? "" : emp.getEmail(),
                phone,
                emp == null ? null : emp.getUserId(),
                d.getLicenseNo(),
                d.getLicenseClass(),
                d.getLicenseExpiry(),
                d.getMedicalExpiry(),
                d.getHomeLocationId(),
                d.getMaxDailyHours(),
                d.getMaxWeeklyHours(),
                d.getRestHoursMin(),
                d.getOperationalStatus(),
                d.isActive(),
                isAvailableForAssignment(d),
                d.getNotes(),
                d.getCreatedAt(),
                d.getUpdatedAt()
        );
    }

    @Transactional
    public void softDeleteDriver(UUID id) {
        TmsDriver driver = getDriver(id);
        driver.setActive(false);
        driver.setOperationalStatus(TmsDriverOpsStatus.OUT_OF_SERVICE);
        driver.setDeletedAt(Instant.now());
        driverRepository.save(driver);
    }

    @Transactional(readOnly = true)
    public List<TmsDriverDocument> listDriverDocuments(UUID driverId) {
        getDriver(driverId);
        return driverDocumentRepository.findByDriverIdAndDeletedAtIsNullOrderByCreatedAtDesc(driverId);
    }

    @Transactional(readOnly = true)
    public TmsDriverDocument getDriverDocument(UUID id) {
        return driverDocumentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Driver document not found"));
    }

    @Transactional
    public TmsDriverDocument createDriverDocument(
            UUID driverId,
            TmsDriverDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
        TmsDriver driver = getDriver(driverId);
        TmsDriverDocument doc = new TmsDriverDocument();
        doc.setOrganisationId(driver.getOrganisationId());
        doc.setDriverId(driverId);
        doc.setDocType(docType == null ? TmsDriverDocType.OTHER : docType);
        doc.setTitle(blankToEmpty(title));
        doc.setDocumentNumber(blankToEmpty(documentNumber));
        doc.setIssuedOn(issuedOn);
        doc.setExpiresOn(expiresOn);
        doc.setFileId(fileId);
        doc.setNotes(blankToEmpty(notes));
        TmsDriverDocument saved = driverDocumentRepository.save(doc);
        syncDriverComplianceFromDocument(driver, saved);
        return saved;
    }

    @Transactional
    public TmsDriverDocument updateDriverDocument(
            UUID id,
            TmsDriverDocType docType,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            UUID fileId,
            String notes
    ) {
        TmsDriverDocument doc = getDriverDocument(id);
        TmsDriver driver = getDriver(doc.getDriverId());
        if (docType != null) {
            doc.setDocType(docType);
        }
        if (title != null) {
            doc.setTitle(blankToEmpty(title));
        }
        if (documentNumber != null) {
            doc.setDocumentNumber(blankToEmpty(documentNumber));
        }
        if (issuedOn != null) {
            doc.setIssuedOn(issuedOn);
        }
        if (expiresOn != null) {
            doc.setExpiresOn(expiresOn);
        }
        if (fileId != null) {
            doc.setFileId(fileId);
        }
        if (notes != null) {
            doc.setNotes(blankToEmpty(notes));
        }
        TmsDriverDocument saved = driverDocumentRepository.save(doc);
        syncDriverComplianceFromDocument(driver, saved);
        return saved;
    }

    @Transactional
    public void softDeleteDriverDocument(UUID id) {
        TmsDriverDocument doc = getDriverDocument(id);
        doc.setDeletedAt(Instant.now());
        driverDocumentRepository.save(doc);
    }

    @Transactional(readOnly = true)
    public List<TmsDriverShift> listDriverShifts(UUID driverId, Instant from, Instant to) {
        getDriver(driverId);
        if (from != null && to != null) {
            return driverShiftRepository.findInWindow(driverId, from, to);
        }
        return driverShiftRepository.findByDriverIdAndDeletedAtIsNullOrderByStartsAtDesc(driverId);
    }

    @Transactional
    public TmsDriverShift createDriverShift(
            UUID driverId,
            Instant startsAt,
            Instant endsAt,
            TmsDriverShiftType shiftType,
            String notes
    ) {
        TmsDriver driver = getDriver(driverId);
        if (startsAt == null || endsAt == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "startsAt and endsAt are required");
        }
        if (!endsAt.isAfter(startsAt)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "endsAt must be after startsAt");
        }
        TmsDriverShift shift = new TmsDriverShift();
        shift.setOrganisationId(driver.getOrganisationId());
        shift.setDriverId(driverId);
        shift.setStartsAt(startsAt);
        shift.setEndsAt(endsAt);
        shift.setShiftType(shiftType == null ? TmsDriverShiftType.PLANNED : shiftType);
        shift.setNotes(blankToEmpty(notes));
        return driverShiftRepository.save(shift);
    }

    @Transactional
    public TmsDriverShift updateDriverShift(
            UUID id,
            Instant startsAt,
            Instant endsAt,
            TmsDriverShiftType shiftType,
            String notes
    ) {
        TmsDriverShift shift = driverShiftRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Driver shift not found"));
        Instant nextStart = startsAt != null ? startsAt : shift.getStartsAt();
        Instant nextEnd = endsAt != null ? endsAt : shift.getEndsAt();
        if (!nextEnd.isAfter(nextStart)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "endsAt must be after startsAt");
        }
        shift.setStartsAt(nextStart);
        shift.setEndsAt(nextEnd);
        if (shiftType != null) {
            shift.setShiftType(shiftType);
        }
        if (notes != null) {
            shift.setNotes(blankToEmpty(notes));
        }
        return driverShiftRepository.save(shift);
    }

    @Transactional
    public void softDeleteDriverShift(UUID id) {
        TmsDriverShift shift = driverShiftRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Driver shift not found"));
        shift.setDeletedAt(Instant.now());
        driverShiftRepository.save(shift);
    }

    @Transactional(readOnly = true)
    public List<TmsTrip> listDriverAssignments(UUID driverId) {
        getDriver(driverId);
        return tripRepository.findByDriverIdAndDeletedAtIsNullOrderByScheduledDepartureDesc(driverId);
    }

    @Transactional(readOnly = true)
    public com.company.application.tms.web.TmsDtos.DriverPerformanceResponse driverPerformance(UUID driverId) {
        getDriver(driverId);
        List<TmsTrip> trips = tripRepository.findByDriverIdAndDeletedAtIsNullOrderByScheduledDepartureDesc(driverId);
        int completed = 0;
        int cancelled = 0;
        int active = 0;
        int onTime = 0;
        int late = 0;
        BigDecimal distance = BigDecimal.ZERO;
        for (TmsTrip t : trips) {
            if (t.getStatus() == TmsTripStatus.COMPLETED) {
                completed++;
                if (t.getScheduledArrival() != null && t.getActualArrival() != null) {
                    if (!t.getActualArrival().isAfter(t.getScheduledArrival())) {
                        onTime++;
                    } else {
                        late++;
                    }
                }
            } else if (t.getStatus() == TmsTripStatus.CANCELLED) {
                cancelled++;
            } else {
                active++;
            }
            if (t.getDistanceKm() != null) {
                distance = distance.add(t.getDistanceKm());
            } else if (t.getActualDistanceKm() != null) {
                distance = distance.add(t.getActualDistanceKm());
            }
        }
        return new com.company.application.tms.web.TmsDtos.DriverPerformanceResponse(
                driverId,
                trips.size(),
                completed,
                cancelled,
                active,
                distance,
                onTime,
                late
        );
    }

    private void syncDriverComplianceFromDocument(TmsDriver driver, TmsDriverDocument doc) {
        if (doc.getExpiresOn() == null) {
            return;
        }
        boolean dirty = false;
        if (doc.getDocType() == TmsDriverDocType.LICENSE) {
            if (driver.getLicenseExpiry() == null || doc.getExpiresOn().isAfter(driver.getLicenseExpiry())) {
                driver.setLicenseExpiry(doc.getExpiresOn());
                dirty = true;
            }
        } else if (doc.getDocType() == TmsDriverDocType.MEDICAL_CERT) {
            if (driver.getMedicalExpiry() == null || doc.getExpiresOn().isAfter(driver.getMedicalExpiry())) {
                driver.setMedicalExpiry(doc.getExpiresOn());
                dirty = true;
            }
        }
        if (dirty) {
            driverRepository.save(driver);
        }
    }

    @Transactional
    public void setVehicleOperationalStatus(UUID vehicleId, TmsVehicleOpsStatus status) {
        if (vehicleId == null || status == null) {
            return;
        }
        TmsVehicle vehicle = getVehicle(vehicleId);
        vehicle.setOperationalStatus(status);
        vehicleRepository.save(vehicle);
    }

    @Transactional
    public void setDriverOperationalStatus(UUID driverId, TmsDriverOpsStatus status) {
        if (driverId == null || status == null) {
            return;
        }
        TmsDriver driver = getDriver(driverId);
        driver.setOperationalStatus(status);
        driverRepository.save(driver);
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String requireCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "code is required");
        }
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private static String requirePlate(String plate) {
        if (plate == null || plate.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "plateNumber is required");
        }
        return plate.trim().toUpperCase(Locale.ROOT);
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
        }
        return name.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static TmsGpsProvider resolveGpsProvider(TmsGpsProvider provider, String deviceId) {
        boolean hasDevice = deviceId != null && !deviceId.isBlank();
        if (!hasDevice) {
            return TmsGpsProvider.NONE;
        }
        if (provider == null || provider == TmsGpsProvider.NONE) {
            return TmsGpsProvider.GENERIC;
        }
        return provider;
    }
}