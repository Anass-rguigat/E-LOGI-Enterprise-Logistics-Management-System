package com.company.application.tms.web;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.tms.TmsFleetService;
import com.company.application.tms.TmsLocationType;
import java.time.Instant;

import com.company.application.tms.web.TmsDtos.CreateDriverDocumentRequest;
import com.company.application.tms.web.TmsDtos.CreateDriverRequest;
import com.company.application.tms.web.TmsDtos.CreateDriverShiftRequest;
import com.company.application.tms.web.TmsDtos.CreateLocationRequest;
import com.company.application.tms.web.TmsDtos.CreateModeRequest;
import com.company.application.tms.web.TmsDtos.CreateVehicleDocumentRequest;
import com.company.application.tms.web.TmsDtos.CreateVehicleRequest;
import com.company.application.tms.web.TmsDtos.DriverAssignmentHistoryResponse;
import com.company.application.tms.web.TmsDtos.DriverDocumentResponse;
import com.company.application.tms.web.TmsDtos.DriverPerformanceResponse;
import com.company.application.tms.web.TmsDtos.DriverResponse;
import com.company.application.tms.web.TmsDtos.DriverShiftResponse;
import com.company.application.tms.web.TmsDtos.ImportWarehousesRequest;
import com.company.application.tms.web.TmsDtos.LocationResponse;
import com.company.application.tms.web.TmsDtos.ModeResponse;
import com.company.application.tms.web.TmsDtos.UpdateDriverDocumentRequest;
import com.company.application.tms.web.TmsDtos.UpdateDriverRequest;
import com.company.application.tms.web.TmsDtos.UpdateDriverShiftRequest;
import com.company.application.tms.web.TmsDtos.UpdateLocationRequest;
import com.company.application.tms.web.TmsDtos.UpdateModeRequest;
import com.company.application.tms.web.TmsDtos.UpdateVehicleDocumentRequest;
import com.company.application.tms.web.TmsDtos.UpdateVehicleRequest;
import com.company.application.tms.web.TmsDtos.VehicleAssignmentHistoryResponse;
import com.company.application.tms.web.TmsDtos.VehicleDocumentResponse;
import com.company.application.tms.web.TmsDtos.VehicleResponse;

@RestController
@RequestMapping("/api/v1/tms")
public class TmsFleetController {

    private final TmsFleetService fleetService;

    public TmsFleetController(TmsFleetService fleetService) {
        this.fleetService = fleetService;
    }

    @GetMapping("/modes")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<ModeResponse> listModes(
            @RequestParam(required = false) UUID organisationId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) String q
    ) {
        return fleetService.searchModes(organisationId, activeOnly, q).stream().map(ModeResponse::from).toList();
    }

    @GetMapping("/modes/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public ModeResponse getMode(@PathVariable UUID id) {
        return ModeResponse.from(fleetService.getMode(id));
    }

    @PostMapping("/modes")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public ModeResponse createMode(@Valid @RequestBody CreateModeRequest body) {
        return ModeResponse.from(fleetService.createMode(
                body.organisationId(),
                body.code(),
                body.name(),
                body.description(),
                body.category(),
                body.avgSpeedKmh(),
                body.maxSpeedKmh(),
                body.costPerKm(),
                body.costPerHour(),
                body.co2GPerKm(),
                body.defaultLoadMinutes(),
                body.defaultUnloadMinutes(),
                body.transitBufferPct(),
                body.requiresDriver(),
                body.requiresVehicle(),
                body.hazmatAllowed(),
                body.refrigeratedCapable(),
                body.notes(),
                body.active() == null || body.active()
        ));
    }

    @PutMapping("/modes/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public ModeResponse updateMode(@PathVariable UUID id, @Valid @RequestBody UpdateModeRequest body) {
        return ModeResponse.from(fleetService.updateMode(
                id,
                body.code(),
                body.name(),
                body.description(),
                body.category(),
                body.avgSpeedKmh(),
                body.maxSpeedKmh(),
                body.costPerKm(),
                body.costPerHour(),
                body.co2GPerKm(),
                body.defaultLoadMinutes(),
                body.defaultUnloadMinutes(),
                body.transitBufferPct(),
                body.requiresDriver(),
                body.requiresVehicle(),
                body.hazmatAllowed(),
                body.refrigeratedCapable(),
                body.notes(),
                body.active()));
    }

    @DeleteMapping("/modes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteMode(@PathVariable UUID id) {
        fleetService.softDeleteMode(id);
    }

    @GetMapping("/locations")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<LocationResponse> listLocations(
            @RequestParam UUID organisationId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) TmsLocationType locationType,
            @RequestParam(required = false) String q
    ) {
        return fleetService.searchLocations(organisationId, activeOnly, locationType, q).stream()
                .map(LocationResponse::from).toList();
    }

    @GetMapping("/locations/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public LocationResponse getLocation(@PathVariable UUID id) {
        return LocationResponse.from(fleetService.getLocation(id));
    }

    @PostMapping("/locations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public LocationResponse createLocation(@Valid @RequestBody CreateLocationRequest body) {
        return LocationResponse.from(fleetService.createLocation(
                body.organisationId(),
                body.code(),
                body.name(),
                body.locationType(),
                body.address(),
                body.city(),
                body.country(),
                body.latitude(),
                body.longitude(),
                body.warehouseId(),
                body.active() == null || body.active(),
                body.notes()
        ));
    }

    @PutMapping("/locations/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public LocationResponse updateLocation(@PathVariable UUID id, @Valid @RequestBody UpdateLocationRequest body) {
        return LocationResponse.from(fleetService.updateLocation(
                id,
                body.code(),
                body.name(),
                body.locationType(),
                body.address(),
                body.city(),
                body.country(),
                body.latitude(),
                body.longitude(),
                body.warehouseId(),
                body.active(),
                body.notes()
        ));
    }

    @DeleteMapping("/locations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteLocation(@PathVariable UUID id) {
        fleetService.softDeleteLocation(id);
    }

    @PostMapping("/locations/import-warehouses")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public List<LocationResponse> importWarehouses(@Valid @RequestBody ImportWarehousesRequest body) {
        return fleetService.importWarehousesAsLocations(body.organisationId()).stream()
                .map(LocationResponse::from)
                .toList();
    }

    @GetMapping("/vehicles")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<VehicleResponse> listVehicles(
            @RequestParam UUID organisationId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) UUID modeId,
            @RequestParam(required = false) String q
    ) {
        return fleetService.searchVehicles(organisationId, activeOnly, modeId, q).stream()
                .map(VehicleResponse::from).toList();
    }

    @GetMapping("/vehicles/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public VehicleResponse getVehicle(@PathVariable UUID id) {
        return VehicleResponse.from(fleetService.getVehicle(id));
    }

    @PostMapping("/vehicles")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public VehicleResponse createVehicle(@Valid @RequestBody CreateVehicleRequest body) {
        return VehicleResponse.from(fleetService.createVehicle(
                body.organisationId(),
                body.code(),
                body.plateNumber(),
                body.name(),
                body.modeId(),
                body.vehicleType(),
                body.make(),
                body.model(),
                body.modelYear(),
                body.vin(),
                body.color(),
                body.maxWeightKg(),
                body.maxVolumeM3(),
                body.maxPallets(),
                body.lengthM(),
                body.widthM(),
                body.heightM(),
                body.fuelType(),
                body.fuelCapacityL(),
                body.odometerKm(),
                body.operationalStatus(),
                body.homeLocationId(),
                body.insuranceExpiry(),
                body.registrationExpiry(),
                body.technicalInspectionExpiry(),
                body.lastServiceAt(),
                body.nextServiceAt(),
                body.gpsDeviceId(),
                body.gpsProvider(),
                body.active() == null || body.active(),
                body.notes()
        ));
    }

    @PutMapping("/vehicles/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public VehicleResponse updateVehicle(@PathVariable UUID id, @Valid @RequestBody UpdateVehicleRequest body) {
        return VehicleResponse.from(fleetService.updateVehicle(
                id,
                body.code(),
                body.plateNumber(),
                body.name(),
                body.modeId(),
                body.vehicleType(),
                body.make(),
                body.model(),
                body.modelYear(),
                body.vin(),
                body.color(),
                body.maxWeightKg(),
                body.maxVolumeM3(),
                body.maxPallets(),
                body.lengthM(),
                body.widthM(),
                body.heightM(),
                body.fuelType(),
                body.fuelCapacityL(),
                body.odometerKm(),
                body.operationalStatus(),
                body.homeLocationId(),
                body.insuranceExpiry(),
                body.registrationExpiry(),
                body.technicalInspectionExpiry(),
                body.lastServiceAt(),
                body.nextServiceAt(),
                body.gpsDeviceId(),
                body.gpsProvider(),
                body.active(),
                body.notes()
        ));
    }

    @DeleteMapping("/vehicles/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteVehicle(@PathVariable UUID id) {
        fleetService.softDeleteVehicle(id);
    }

    @GetMapping("/vehicles/{id}/documents")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<VehicleDocumentResponse> listVehicleDocuments(@PathVariable UUID id) {
        return fleetService.listVehicleDocuments(id).stream().map(VehicleDocumentResponse::from).toList();
    }

    @PostMapping("/vehicles/{id}/documents")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public VehicleDocumentResponse createVehicleDocument(
            @PathVariable UUID id,
            @Valid @RequestBody CreateVehicleDocumentRequest body
    ) {
        return VehicleDocumentResponse.from(fleetService.createVehicleDocument(
                id,
                body.docType(),
                body.title(),
                body.documentNumber(),
                body.issuedOn(),
                body.expiresOn(),
                body.fileId(),
                body.notes()
        ));
    }

    @PutMapping("/vehicles/documents/{documentId}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public VehicleDocumentResponse updateVehicleDocument(
            @PathVariable UUID documentId,
            @Valid @RequestBody UpdateVehicleDocumentRequest body
    ) {
        return VehicleDocumentResponse.from(fleetService.updateVehicleDocument(
                documentId,
                body.docType(),
                body.title(),
                body.documentNumber(),
                body.issuedOn(),
                body.expiresOn(),
                body.fileId(),
                body.notes()
        ));
    }

    @DeleteMapping("/vehicles/documents/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteVehicleDocument(@PathVariable UUID documentId) {
        fleetService.softDeleteVehicleDocument(documentId);
    }

    @GetMapping("/vehicles/{id}/assignments")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<VehicleAssignmentHistoryResponse> listVehicleAssignments(@PathVariable UUID id) {
        return fleetService.listVehicleAssignments(id).stream()
                .map(t -> new VehicleAssignmentHistoryResponse(
                        t.getId(),
                        t.getNumber(),
                        t.getTitle(),
                        t.getStatus(),
                        t.getDriverId(),
                        t.getScheduledDeparture(),
                        t.getScheduledArrival(),
                        t.getActualDeparture(),
                        t.getActualArrival(),
                        t.getDistanceKm(),
                        t.getCreatedAt()
                ))
                .toList();
    }

    @GetMapping("/drivers")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<DriverResponse> listDrivers(
            @RequestParam UUID organisationId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) String q
    ) {
        return fleetService.toDriverResponses(fleetService.searchDrivers(organisationId, activeOnly, q));
    }

    @GetMapping("/drivers/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public DriverResponse getDriver(@PathVariable UUID id) {
        return fleetService.toDriverResponse(fleetService.getDriver(id));
    }

    @PostMapping("/drivers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public DriverResponse createDriver(@Valid @RequestBody CreateDriverRequest body) {
        return fleetService.toDriverResponse(fleetService.createDriver(
                body.organisationId(),
                body.code(),
                body.employeeId(),
                body.licenseNo(),
                body.licenseClass(),
                body.licenseExpiry(),
                body.medicalExpiry(),
                body.homeLocationId(),
                body.maxDailyHours(),
                body.maxWeeklyHours(),
                body.restHoursMin(),
                body.operationalStatus(),
                body.active() == null || body.active(),
                body.notes()
        ));
    }

    @PutMapping("/drivers/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public DriverResponse updateDriver(@PathVariable UUID id, @Valid @RequestBody UpdateDriverRequest body) {
        return fleetService.toDriverResponse(fleetService.updateDriver(
                id,
                body.code(),
                body.employeeId(),
                body.licenseNo(),
                body.licenseClass(),
                body.licenseExpiry(),
                body.medicalExpiry(),
                body.homeLocationId(),
                body.maxDailyHours(),
                body.maxWeeklyHours(),
                body.restHoursMin(),
                body.operationalStatus(),
                body.active(),
                body.notes()
        ));
    }

    @DeleteMapping("/drivers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteDriver(@PathVariable UUID id) {
        fleetService.softDeleteDriver(id);
    }

    @GetMapping("/drivers/{id}/documents")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<DriverDocumentResponse> listDriverDocuments(@PathVariable UUID id) {
        return fleetService.listDriverDocuments(id).stream().map(DriverDocumentResponse::from).toList();
    }

    @PostMapping("/drivers/{id}/documents")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public DriverDocumentResponse createDriverDocument(
            @PathVariable UUID id,
            @Valid @RequestBody CreateDriverDocumentRequest body
    ) {
        return DriverDocumentResponse.from(fleetService.createDriverDocument(
                id,
                body.docType(),
                body.title(),
                body.documentNumber(),
                body.issuedOn(),
                body.expiresOn(),
                body.fileId(),
                body.notes()
        ));
    }

    @PutMapping("/drivers/documents/{documentId}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public DriverDocumentResponse updateDriverDocument(
            @PathVariable UUID documentId,
            @Valid @RequestBody UpdateDriverDocumentRequest body
    ) {
        return DriverDocumentResponse.from(fleetService.updateDriverDocument(
                documentId,
                body.docType(),
                body.title(),
                body.documentNumber(),
                body.issuedOn(),
                body.expiresOn(),
                body.fileId(),
                body.notes()
        ));
    }

    @DeleteMapping("/drivers/documents/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteDriverDocument(@PathVariable UUID documentId) {
        fleetService.softDeleteDriverDocument(documentId);
    }

    @GetMapping("/drivers/{id}/shifts")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<DriverShiftResponse> listDriverShifts(
            @PathVariable UUID id,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to
    ) {
        return fleetService.listDriverShifts(id, from, to).stream().map(DriverShiftResponse::from).toList();
    }

    @PostMapping("/drivers/{id}/shifts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public DriverShiftResponse createDriverShift(
            @PathVariable UUID id,
            @Valid @RequestBody CreateDriverShiftRequest body
    ) {
        return DriverShiftResponse.from(fleetService.createDriverShift(
                id,
                body.startsAt(),
                body.endsAt(),
                body.shiftType(),
                body.notes()
        ));
    }

    @PutMapping("/drivers/shifts/{shiftId}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public DriverShiftResponse updateDriverShift(
            @PathVariable UUID shiftId,
            @Valid @RequestBody UpdateDriverShiftRequest body
    ) {
        return DriverShiftResponse.from(fleetService.updateDriverShift(
                shiftId,
                body.startsAt(),
                body.endsAt(),
                body.shiftType(),
                body.notes()
        ));
    }

    @DeleteMapping("/drivers/shifts/{shiftId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteDriverShift(@PathVariable UUID shiftId) {
        fleetService.softDeleteDriverShift(shiftId);
    }

    @GetMapping("/drivers/{id}/assignments")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<DriverAssignmentHistoryResponse> listDriverAssignments(@PathVariable UUID id) {
        return fleetService.listDriverAssignments(id).stream()
                .map(t -> new DriverAssignmentHistoryResponse(
                        t.getId(),
                        t.getNumber(),
                        t.getTitle(),
                        t.getStatus(),
                        t.getVehicleId(),
                        t.getScheduledDeparture(),
                        t.getScheduledArrival(),
                        t.getActualDeparture(),
                        t.getActualArrival(),
                        t.getDistanceKm(),
                        t.getCreatedAt()
                ))
                .toList();
    }

    @GetMapping("/drivers/{id}/performance")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public DriverPerformanceResponse driverPerformance(@PathVariable UUID id) {
        return fleetService.driverPerformance(id);
    }
}