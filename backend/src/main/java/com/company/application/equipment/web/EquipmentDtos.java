package com.company.application.equipment.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import com.company.application.equipment.EquipmentCategory;
import com.company.application.equipment.EquipmentInspectionResult;
import com.company.application.equipment.EquipmentOrderStatus;
import com.company.application.equipment.EquipmentOrderType;
import com.company.application.equipment.EquipmentPriority;
import com.company.application.equipment.EquipmentScheduleType;
import com.company.application.equipment.EquipmentStatus;
import com.company.application.equipment.WarehouseEquipment;
import com.company.application.equipment.WarehouseEquipmentAssignment;
import com.company.application.equipment.WarehouseEquipmentInspection;
import com.company.application.equipment.WarehouseEquipmentOrder;
import com.company.application.equipment.WarehouseEquipmentPart;
import com.company.application.equipment.WarehouseEquipmentSchedule;
import com.company.application.equipment.WarehouseEquipmentUsageLog;

public final class EquipmentDtos {

    private EquipmentDtos() {
    }

    public record EquipmentResponse(
            UUID id,
            UUID organisationId,
            UUID warehouseId,
            String code,
            String name,
            String serialNumber,
            EquipmentCategory category,
            EquipmentStatus status,
            String manufacturer,
            String model,
            UUID locationId,
            String locationLabel,
            UUID assigneeEmployeeId,
            LocalDate purchaseDate,
            BigDecimal purchaseCost,
            String currency,
            BigDecimal hourMeter,
            LocalDate lastInspectionAt,
            LocalDate nextInspectionAt,
            LocalDate plannedReplacementAt,
            boolean active,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static EquipmentResponse from(WarehouseEquipment e) {
            return new EquipmentResponse(
                    e.getId(), e.getOrganisationId(), e.getWarehouseId(), e.getCode(), e.getName(),
                    e.getSerialNumber(), e.getCategory(), e.getStatus(), e.getManufacturer(), e.getModel(),
                    e.getLocationId(), e.getLocationLabel(), e.getAssigneeEmployeeId(),
                    e.getPurchaseDate(), e.getPurchaseCost(), e.getCurrency(), e.getHourMeter(),
                    e.getLastInspectionAt(), e.getNextInspectionAt(), e.getPlannedReplacementAt(),
                    e.isActive(), e.getNotes(), e.getCreatedAt(), e.getUpdatedAt());
        }
    }

    public record CreateEquipmentRequest(
            @NotNull UUID organisationId,
            @NotNull UUID warehouseId,
            String code,
            @NotBlank String name,
            String serialNumber,
            @NotNull EquipmentCategory category,
            EquipmentStatus status,
            String manufacturer,
            String model,
            UUID locationId,
            String locationLabel,
            LocalDate purchaseDate,
            BigDecimal purchaseCost,
            String currency,
            LocalDate nextInspectionAt,
            LocalDate plannedReplacementAt,
            String notes,
            Boolean active
    ) {
    }

    public record UpdateEquipmentRequest(
            UUID warehouseId,
            String name,
            String serialNumber,
            EquipmentCategory category,
            EquipmentStatus status,
            String manufacturer,
            String model,
            UUID locationId,
            String locationLabel,
            LocalDate purchaseDate,
            BigDecimal purchaseCost,
            String currency,
            LocalDate lastInspectionAt,
            LocalDate nextInspectionAt,
            LocalDate plannedReplacementAt,
            String notes,
            Boolean active
    ) {
    }

    public record AssignEquipmentRequest(UUID employeeId, String notes) {
    }

    public record AssignmentResponse(
            UUID id,
            UUID equipmentId,
            UUID employeeId,
            UUID warehouseId,
            Instant assignedAt,
            Instant releasedAt,
            String notes,
            Instant createdAt
    ) {
        public static AssignmentResponse from(WarehouseEquipmentAssignment a) {
            return new AssignmentResponse(
                    a.getId(), a.getEquipmentId(), a.getEmployeeId(), a.getWarehouseId(),
                    a.getAssignedAt(), a.getReleasedAt(), a.getNotes(), a.getCreatedAt());
        }
    }

    public record CreateInspectionRequest(
            LocalDate inspectedAt,
            EquipmentInspectionResult result,
            String inspectorName,
            LocalDate nextDueAt,
            String notes
    ) {
    }

    public record InspectionResponse(
            UUID id,
            UUID equipmentId,
            LocalDate inspectedAt,
            EquipmentInspectionResult result,
            String inspectorName,
            LocalDate nextDueAt,
            String notes,
            Instant createdAt
    ) {
        public static InspectionResponse from(WarehouseEquipmentInspection i) {
            return new InspectionResponse(
                    i.getId(), i.getEquipmentId(), i.getInspectedAt(), i.getResult(),
                    i.getInspectorName(), i.getNextDueAt(), i.getNotes(), i.getCreatedAt());
        }
    }

    public record UsageStartRequest(UUID employeeId) {
    }

    public record UsageEndRequest(@NotNull UUID usageLogId, BigDecimal hourMeterEnd, String notes) {
    }

    public record UsageLogResponse(
            UUID id,
            UUID equipmentId,
            UUID employeeId,
            Instant startedAt,
            Instant endedAt,
            BigDecimal hourMeterStart,
            BigDecimal hourMeterEnd,
            BigDecimal hoursUsed,
            String notes,
            Instant createdAt
    ) {
        public static UsageLogResponse from(WarehouseEquipmentUsageLog l) {
            return new UsageLogResponse(
                    l.getId(), l.getEquipmentId(), l.getEmployeeId(), l.getStartedAt(), l.getEndedAt(),
                    l.getHourMeterStart(), l.getHourMeterEnd(), l.getHoursUsed(), l.getNotes(), l.getCreatedAt());
        }
    }

    public record EquipmentReminderResponse(
            UUID equipmentId,
            String equipmentCode,
            String equipmentName,
            String reminderType,
            LocalDate dueDate,
            BigDecimal dueHours,
            boolean overdue,
            String detail
    ) {
    }

    public record ScheduleResponse(
            UUID id,
            UUID organisationId,
            UUID equipmentId,
            String title,
            EquipmentScheduleType scheduleType,
            BigDecimal intervalHours,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneHours,
            LocalDate nextDueAt,
            BigDecimal nextDueHours,
            boolean active,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ScheduleResponse from(WarehouseEquipmentSchedule s) {
            return new ScheduleResponse(
                    s.getId(), s.getOrganisationId(), s.getEquipmentId(), s.getTitle(), s.getScheduleType(),
                    s.getIntervalHours(), s.getIntervalDays(), s.getLastDoneAt(), s.getLastDoneHours(),
                    s.getNextDueAt(), s.getNextDueHours(), s.isActive(), s.getNotes(),
                    s.getCreatedAt(), s.getUpdatedAt());
        }
    }

    public record CreateScheduleRequest(
            @NotNull UUID organisationId,
            @NotNull UUID equipmentId,
            @NotBlank String title,
            EquipmentScheduleType scheduleType,
            BigDecimal intervalHours,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneHours,
            String notes,
            Boolean active
    ) {
    }

    public record UpdateScheduleRequest(
            String title,
            EquipmentScheduleType scheduleType,
            BigDecimal intervalHours,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneHours,
            Boolean active,
            String notes
    ) {
    }

    public record OrderResponse(
            UUID id,
            UUID organisationId,
            String number,
            UUID equipmentId,
            UUID scheduleId,
            EquipmentOrderType orderType,
            EquipmentOrderStatus status,
            EquipmentPriority priority,
            String title,
            String description,
            boolean immobilize,
            boolean wasImmobilized,
            BigDecimal laborCost,
            BigDecimal partsCost,
            BigDecimal otherCost,
            BigDecimal totalCost,
            String currency,
            BigDecimal hourMeterAtService,
            String vendorName,
            Instant requestedAt,
            Instant startedAt,
            Instant completedAt,
            String notes,
            Instant createdAt,
            Instant updatedAt,
            List<PartResponse> parts
    ) {
        public static OrderResponse from(WarehouseEquipmentOrder o, List<WarehouseEquipmentPart> parts) {
            return new OrderResponse(
                    o.getId(), o.getOrganisationId(), o.getNumber(), o.getEquipmentId(), o.getScheduleId(),
                    o.getOrderType(), o.getStatus(), o.getPriority(), o.getTitle(), o.getDescription(),
                    o.isImmobilize(), o.isWasImmobilized(), o.getLaborCost(), o.getPartsCost(), o.getOtherCost(),
                    o.getTotalCost(), o.getCurrency(), o.getHourMeterAtService(), o.getVendorName(),
                    o.getRequestedAt(), o.getStartedAt(), o.getCompletedAt(), o.getNotes(),
                    o.getCreatedAt(), o.getUpdatedAt(),
                    parts == null ? List.of() : parts.stream().map(PartResponse::from).toList());
        }
    }

    public record CreateOrderRequest(
            @NotNull UUID organisationId,
            @NotNull UUID equipmentId,
            UUID scheduleId,
            EquipmentOrderType orderType,
            EquipmentPriority priority,
            @NotBlank String title,
            String description,
            Boolean immobilize,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal hourMeterAtService,
            String vendorName,
            String notes
    ) {
    }

    public record UpdateOrderRequest(
            EquipmentOrderType orderType,
            EquipmentPriority priority,
            String title,
            String description,
            Boolean immobilize,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal hourMeterAtService,
            String vendorName,
            String notes
    ) {
    }

    public record AdvanceOrderStatusRequest(@NotNull EquipmentOrderStatus status) {
    }

    public record CreatePartRequest(
            String partCode,
            @NotBlank String partName,
            BigDecimal quantity,
            BigDecimal unitCost,
            String notes
    ) {
    }

    public record PartResponse(
            UUID id,
            UUID orderId,
            String partCode,
            String partName,
            BigDecimal quantity,
            BigDecimal unitCost,
            BigDecimal totalCost,
            String notes,
            Instant createdAt
    ) {
        public static PartResponse from(WarehouseEquipmentPart p) {
            return new PartResponse(
                    p.getId(), p.getOrderId(), p.getPartCode(), p.getPartName(), p.getQuantity(),
                    p.getUnitCost(), p.getTotalCost(), p.getNotes(), p.getCreatedAt());
        }
    }
}