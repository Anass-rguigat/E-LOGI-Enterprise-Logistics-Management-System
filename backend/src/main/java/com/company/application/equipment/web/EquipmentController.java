package com.company.application.equipment.web;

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
import com.company.application.equipment.EquipmentCategory;
import com.company.application.equipment.EquipmentMaintenanceService;
import com.company.application.equipment.EquipmentOrderStatus;
import com.company.application.equipment.EquipmentService;
import com.company.application.equipment.EquipmentStatus;
import com.company.application.equipment.web.EquipmentDtos.AdvanceOrderStatusRequest;
import com.company.application.equipment.web.EquipmentDtos.AssignEquipmentRequest;
import com.company.application.equipment.web.EquipmentDtos.AssignmentResponse;
import com.company.application.equipment.web.EquipmentDtos.CreateEquipmentRequest;
import com.company.application.equipment.web.EquipmentDtos.CreateInspectionRequest;
import com.company.application.equipment.web.EquipmentDtos.CreateOrderRequest;
import com.company.application.equipment.web.EquipmentDtos.CreatePartRequest;
import com.company.application.equipment.web.EquipmentDtos.CreateScheduleRequest;
import com.company.application.equipment.web.EquipmentDtos.EquipmentReminderResponse;
import com.company.application.equipment.web.EquipmentDtos.EquipmentResponse;
import com.company.application.equipment.web.EquipmentDtos.InspectionResponse;
import com.company.application.equipment.web.EquipmentDtos.OrderResponse;
import com.company.application.equipment.web.EquipmentDtos.PartResponse;
import com.company.application.equipment.web.EquipmentDtos.ScheduleResponse;
import com.company.application.equipment.web.EquipmentDtos.UpdateEquipmentRequest;
import com.company.application.equipment.web.EquipmentDtos.UpdateScheduleRequest;
import com.company.application.equipment.web.EquipmentDtos.UsageEndRequest;
import com.company.application.equipment.web.EquipmentDtos.UsageLogResponse;
import com.company.application.equipment.web.EquipmentDtos.UsageStartRequest;

@RestController
@RequestMapping("/api/v1/equipment")
public class EquipmentController {

    private final EquipmentService equipmentService;
    private final EquipmentMaintenanceService maintenanceService;

    public EquipmentController(EquipmentService equipmentService, EquipmentMaintenanceService maintenanceService) {
        this.equipmentService = equipmentService;
        this.maintenanceService = maintenanceService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "')")
    @Transactional(readOnly = true)
    public List<EquipmentResponse> list(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) EquipmentCategory category,
            @RequestParam(required = false) EquipmentStatus status,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) String q
    ) {
        return equipmentService.search(organisationId, warehouseId, category, status, activeOnly, q).stream()
                .map(EquipmentResponse::from)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_CREATE + "')")
    public EquipmentResponse create(@Valid @RequestBody CreateEquipmentRequest body) {
        return EquipmentResponse.from(equipmentService.create(
                body.organisationId(), body.warehouseId(), body.code(), body.name(), body.serialNumber(),
                body.category(), body.status(), body.manufacturer(), body.model(), body.locationId(),
                body.locationLabel(), body.purchaseDate(), body.purchaseCost(), body.currency(),
                body.nextInspectionAt(), body.plannedReplacementAt(), body.notes(),
                body.active() == null || body.active()));
    }

    @GetMapping("/reminders")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "')")
    @Transactional(readOnly = true)
    public List<EquipmentReminderResponse> reminders(@RequestParam UUID organisationId) {
        return equipmentService.reminders(organisationId);
    }

    @GetMapping("/schedules")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "') or hasAuthority('"
            + Permissions.EQUIPMENT_MAINTAIN + "')")
    @Transactional(readOnly = true)
    public List<ScheduleResponse> listSchedules(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID equipmentId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly
    ) {
        return maintenanceService.listSchedules(organisationId, equipmentId, activeOnly).stream()
                .map(ScheduleResponse::from)
                .toList();
    }

    @PostMapping("/schedules")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public ScheduleResponse createSchedule(@Valid @RequestBody CreateScheduleRequest body) {
        return ScheduleResponse.from(maintenanceService.createSchedule(
                body.organisationId(), body.equipmentId(), body.title(), body.scheduleType(),
                body.intervalHours(), body.intervalDays(), body.lastDoneAt(), body.lastDoneHours(),
                body.notes(), body.active() == null || body.active()));
    }

    @PutMapping("/schedules/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public ScheduleResponse updateSchedule(
            @PathVariable UUID id, @Valid @RequestBody UpdateScheduleRequest body
    ) {
        return ScheduleResponse.from(maintenanceService.updateSchedule(
                id, body.title(), body.scheduleType(), body.intervalHours(), body.intervalDays(),
                body.lastDoneAt(), body.lastDoneHours(), body.active(), body.notes()));
    }

    @DeleteMapping("/schedules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public void deleteSchedule(@PathVariable UUID id) {
        maintenanceService.softDeleteSchedule(id);
    }

    @GetMapping("/orders")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "') or hasAuthority('"
            + Permissions.EQUIPMENT_MAINTAIN + "')")
    @Transactional(readOnly = true)
    public List<OrderResponse> listOrders(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID equipmentId,
            @RequestParam(required = false) EquipmentOrderStatus status
    ) {
        return maintenanceService.listOrders(organisationId, equipmentId, status).stream()
                .map(o -> OrderResponse.from(o, maintenanceService.listParts(o.getId())))
                .toList();
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public OrderResponse createOrder(@Valid @RequestBody CreateOrderRequest body) {
        var order = maintenanceService.createOrder(
                body.organisationId(), body.equipmentId(), body.scheduleId(), body.orderType(),
                body.priority(), body.title(), body.description(),
                body.immobilize() != null && body.immobilize(),
                body.laborCost(), body.otherCost(), body.currency(), body.hourMeterAtService(),
                body.vendorName(), body.notes());
        return OrderResponse.from(order, List.of());
    }

    @GetMapping("/orders/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "') or hasAuthority('"
            + Permissions.EQUIPMENT_MAINTAIN + "')")
    @Transactional(readOnly = true)
    public OrderResponse getOrder(@PathVariable UUID id) {
        var order = maintenanceService.getOrder(id);
        return OrderResponse.from(order, maintenanceService.listParts(id));
    }

    @PutMapping("/orders/{id}/status")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public OrderResponse advanceOrder(
            @PathVariable UUID id, @Valid @RequestBody AdvanceOrderStatusRequest body
    ) {
        var order = maintenanceService.advanceOrder(id, body.status());
        return OrderResponse.from(order, maintenanceService.listParts(id));
    }

    @PostMapping("/orders/{id}/parts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public PartResponse addPart(@PathVariable UUID id, @Valid @RequestBody CreatePartRequest body) {
        return PartResponse.from(maintenanceService.addPart(
                id, body.partCode(), body.partName(), body.quantity(), body.unitCost(), body.notes()));
    }

    @DeleteMapping("/orders/{id}/parts/{partId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_MAINTAIN + "') or hasAuthority('"
            + Permissions.EQUIPMENT_UPDATE + "')")
    public void removePart(@PathVariable UUID id, @PathVariable UUID partId) {
        maintenanceService.removePart(partId);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "')")
    @Transactional(readOnly = true)
    public EquipmentResponse get(@PathVariable UUID id) {
        return EquipmentResponse.from(equipmentService.get(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_UPDATE + "')")
    public EquipmentResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateEquipmentRequest body) {
        return EquipmentResponse.from(equipmentService.update(
                id, body.warehouseId(), body.name(), body.serialNumber(), body.category(), body.status(),
                body.manufacturer(), body.model(), body.locationId(), body.locationLabel(),
                body.purchaseDate(), body.purchaseCost(), body.currency(), body.lastInspectionAt(),
                body.nextInspectionAt(), body.plannedReplacementAt(), body.notes(), body.active()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_DELETE + "')")
    public void delete(@PathVariable UUID id) {
        equipmentService.softDelete(id);
    }

    @PostMapping("/{id}/assign")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_UPDATE + "')")
    public EquipmentResponse assign(@PathVariable UUID id, @Valid @RequestBody AssignEquipmentRequest body) {
        return EquipmentResponse.from(equipmentService.assign(id, body.employeeId(), body.notes()));
    }

    @PostMapping("/{id}/release")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_UPDATE + "')")
    public EquipmentResponse release(@PathVariable UUID id) {
        return EquipmentResponse.from(equipmentService.release(id));
    }

    @GetMapping("/{id}/assignments")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "')")
    @Transactional(readOnly = true)
    public List<AssignmentResponse> listAssignments(@PathVariable UUID id) {
        return equipmentService.listAssignments(id).stream().map(AssignmentResponse::from).toList();
    }

    @PostMapping("/{id}/inspections")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_UPDATE + "')")
    public InspectionResponse recordInspection(
            @PathVariable UUID id, @Valid @RequestBody CreateInspectionRequest body
    ) {
        return InspectionResponse.from(equipmentService.recordInspection(
                id, body.inspectedAt(), body.result(), body.inspectorName(), body.nextDueAt(), body.notes()));
    }

    @GetMapping("/{id}/inspections")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "')")
    @Transactional(readOnly = true)
    public List<InspectionResponse> listInspections(@PathVariable UUID id) {
        return equipmentService.listInspections(id).stream().map(InspectionResponse::from).toList();
    }

    @PostMapping("/{id}/usage/start")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_UPDATE + "')")
    public UsageLogResponse startUsage(
            @PathVariable UUID id, @RequestBody(required = false) UsageStartRequest body
    ) {
        UUID employeeId = body == null ? null : body.employeeId();
        return UsageLogResponse.from(equipmentService.startUsage(id, employeeId));
    }

    @PostMapping("/{id}/usage/end")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_UPDATE + "')")
    public UsageLogResponse endUsage(@PathVariable UUID id, @Valid @RequestBody UsageEndRequest body) {
        return UsageLogResponse.from(
                equipmentService.endUsage(id, body.usageLogId(), body.hourMeterEnd(), body.notes()));
    }

    @GetMapping("/{id}/usage")
    @PreAuthorize("hasAuthority('" + Permissions.EQUIPMENT_READ + "')")
    @Transactional(readOnly = true)
    public List<UsageLogResponse> listUsage(@PathVariable UUID id) {
        return equipmentService.listUsage(id).stream().map(UsageLogResponse::from).toList();
    }
}