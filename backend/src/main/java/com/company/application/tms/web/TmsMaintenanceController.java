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
import com.company.application.tms.TmsMaintOrderStatus;
import com.company.application.tms.TmsMaintenanceService;
import com.company.application.tms.web.TmsDtos.AdvanceMaintenanceOrderRequest;
import com.company.application.tms.web.TmsDtos.CreateMaintenanceOrderRequest;
import com.company.application.tms.web.TmsDtos.CreateMaintenancePartRequest;
import com.company.application.tms.web.TmsDtos.CreateMaintenanceScheduleRequest;
import com.company.application.tms.web.TmsDtos.MaintenanceOrderResponse;
import com.company.application.tms.web.TmsDtos.MaintenancePartResponse;
import com.company.application.tms.web.TmsDtos.MaintenanceReminderResponse;
import com.company.application.tms.web.TmsDtos.MaintenanceScheduleResponse;
import com.company.application.tms.web.TmsDtos.UpdateMaintenanceOrderRequest;
import com.company.application.tms.web.TmsDtos.UpdateMaintenanceScheduleRequest;

@RestController
@RequestMapping("/api/v1/tms/maintenance")
public class TmsMaintenanceController {

    private final TmsMaintenanceService maintenanceService;

    public TmsMaintenanceController(TmsMaintenanceService maintenanceService) {
        this.maintenanceService = maintenanceService;
    }

    @GetMapping("/schedules")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<MaintenanceScheduleResponse> listSchedules(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID vehicleId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly
    ) {
        return maintenanceService.listSchedules(organisationId, vehicleId, activeOnly).stream()
                .map(MaintenanceScheduleResponse::from).toList();
    }

    @PostMapping("/schedules")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public MaintenanceScheduleResponse createSchedule(@Valid @RequestBody CreateMaintenanceScheduleRequest body) {
        return MaintenanceScheduleResponse.from(maintenanceService.createSchedule(
                body.organisationId(), body.vehicleId(), body.title(), body.scheduleType(),
                body.intervalKm(), body.intervalDays(), body.lastDoneAt(), body.lastDoneOdometerKm(),
                body.notes(), body.active() == null || body.active()));
    }

    @PutMapping("/schedules/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public MaintenanceScheduleResponse updateSchedule(
            @PathVariable UUID id, @Valid @RequestBody UpdateMaintenanceScheduleRequest body
    ) {
        return MaintenanceScheduleResponse.from(maintenanceService.updateSchedule(
                id, body.title(), body.scheduleType(), body.intervalKm(), body.intervalDays(),
                body.lastDoneAt(), body.lastDoneOdometerKm(), body.active(), body.notes()));
    }

    @DeleteMapping("/schedules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteSchedule(@PathVariable UUID id) {
        maintenanceService.softDeleteSchedule(id);
    }

    @GetMapping("/reminders")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<MaintenanceReminderResponse> reminders(
            @RequestParam UUID organisationId,
            @RequestParam(required = false, defaultValue = "14") int withinDays
    ) {
        return maintenanceService.reminders(organisationId, withinDays);
    }

    @GetMapping("/orders")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<MaintenanceOrderResponse> listOrders(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID vehicleId,
            @RequestParam(required = false) TmsMaintOrderStatus status,
            @RequestParam(required = false) String q
    ) {
        return maintenanceService.listOrders(organisationId, vehicleId, status, q).stream()
                .map(MaintenanceOrderResponse::from).toList();
    }

    @GetMapping("/orders/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public MaintenanceOrderResponse getOrder(@PathVariable UUID id) {
        return MaintenanceOrderResponse.from(maintenanceService.getOrder(id));
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public MaintenanceOrderResponse createOrder(@Valid @RequestBody CreateMaintenanceOrderRequest body) {
        return MaintenanceOrderResponse.from(maintenanceService.createOrder(
                body.organisationId(), body.vehicleId(), body.scheduleId(), body.requestedByDriverId(),
                body.orderType(), body.priority(), body.title(), body.description(),
                body.immobilizeVehicle() != null && body.immobilizeVehicle(),
                body.laborCost(), body.otherCost(), body.currency(), body.odometerAtService(),
                body.vendorName(), body.notes()));
    }

    @PutMapping("/orders/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public MaintenanceOrderResponse updateOrder(
            @PathVariable UUID id, @Valid @RequestBody UpdateMaintenanceOrderRequest body
    ) {
        return MaintenanceOrderResponse.from(maintenanceService.updateOrder(
                id, body.orderType(), body.priority(), body.title(), body.description(),
                body.immobilizeVehicle(), body.laborCost(), body.otherCost(), body.currency(),
                body.odometerAtService(), body.vendorName(), body.notes()));
    }

    @PostMapping("/orders/{id}/advance")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public MaintenanceOrderResponse advance(
            @PathVariable UUID id, @Valid @RequestBody AdvanceMaintenanceOrderRequest body
    ) {
        return MaintenanceOrderResponse.from(maintenanceService.advanceOrder(id, body.status()));
    }

    @DeleteMapping("/orders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteOrder(@PathVariable UUID id) {
        maintenanceService.softDeleteOrder(id);
    }

    @GetMapping("/orders/{id}/parts")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<MaintenancePartResponse> listParts(@PathVariable UUID id) {
        return maintenanceService.listParts(id).stream().map(MaintenancePartResponse::from).toList();
    }

    @PostMapping("/orders/{id}/parts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public MaintenancePartResponse addPart(
            @PathVariable UUID id, @Valid @RequestBody CreateMaintenancePartRequest body
    ) {
        return MaintenancePartResponse.from(maintenanceService.addPart(
                id, body.partCode(), body.partName(), body.quantity(), body.unitCost(), body.notes()));
    }

    @DeleteMapping("/parts/{partId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void removePart(@PathVariable UUID partId) {
        maintenanceService.removePart(partId);
    }
}
