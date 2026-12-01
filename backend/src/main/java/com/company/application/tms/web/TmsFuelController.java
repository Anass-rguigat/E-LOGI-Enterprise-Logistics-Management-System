package com.company.application.tms.web;

import java.time.Instant;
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
import com.company.application.tms.TmsFuelService;
import com.company.application.tms.web.TmsDtos.CreateFuelRecordRequest;
import com.company.application.tms.web.TmsDtos.FuelConsumptionReportResponse;
import com.company.application.tms.web.TmsDtos.FuelRecordResponse;
import com.company.application.tms.web.TmsDtos.UpdateFuelRecordRequest;

@RestController
@RequestMapping("/api/v1/tms/fuel")
public class TmsFuelController {

    private final TmsFuelService fuelService;

    public TmsFuelController(TmsFuelService fuelService) {
        this.fuelService = fuelService;
    }

    @GetMapping("/records")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<FuelRecordResponse> list(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID vehicleId,
            @RequestParam(required = false, defaultValue = "false") boolean abnormalOnly,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to
    ) {
        return fuelService.search(organisationId, vehicleId, abnormalOnly, from, to).stream()
                .map(FuelRecordResponse::from)
                .toList();
    }

    @GetMapping("/records/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public FuelRecordResponse get(@PathVariable UUID id) {
        return FuelRecordResponse.from(fuelService.get(id));
    }

    @PostMapping("/records")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public FuelRecordResponse create(@Valid @RequestBody CreateFuelRecordRequest body) {
        return FuelRecordResponse.from(fuelService.create(
                body.organisationId(),
                body.vehicleId(),
                body.driverId(),
                body.fueledAt(),
                body.quantityL(),
                body.unitPrice(),
                body.currency(),
                body.odometerKm(),
                body.fuelType(),
                body.stationName(),
                body.fullTank(),
                body.notes()
        ));
    }

    @PutMapping("/records/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public FuelRecordResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateFuelRecordRequest body) {
        return FuelRecordResponse.from(fuelService.update(
                id,
                body.driverId(),
                body.fueledAt(),
                body.quantityL(),
                body.unitPrice(),
                body.currency(),
                body.odometerKm(),
                body.fuelType(),
                body.stationName(),
                body.fullTank(),
                body.notes()
        ));
    }

    @DeleteMapping("/records/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void delete(@PathVariable UUID id) {
        fuelService.softDelete(id);
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<FuelRecordResponse> alerts(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to
    ) {
        return fuelService.search(organisationId, null, true, from, to).stream()
                .map(FuelRecordResponse::from)
                .toList();
    }

    @GetMapping("/report")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public FuelConsumptionReportResponse report(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to
    ) {
        return fuelService.report(organisationId, from, to);
    }
}
