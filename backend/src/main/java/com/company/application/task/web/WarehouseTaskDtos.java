package com.company.application.task.web;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

import com.company.application.task.WarehouseTask;
import com.company.application.task.WarehouseTaskAssignment;
import com.company.application.task.WarehouseTaskDashboardService.EmployeeLoad;
import com.company.application.task.WarehouseTaskDashboardService.ProductivitySnapshot;
import com.company.application.task.WarehouseTaskDashboardService.TypeCount;
import com.company.application.task.WarehouseTaskDashboardService.WorkloadSnapshot;
import com.company.application.task.WarehouseTaskPriority;
import com.company.application.task.WarehouseTaskStatus;
import com.company.application.task.WarehouseTaskType;

public final class WarehouseTaskDtos {

    private WarehouseTaskDtos() {
    }

    public record CreateRequest(
            @NotNull UUID warehouseId,
            @NotNull WarehouseTaskType taskType,
            WarehouseTaskPriority priority,
            @NotNull String title,
            String description,
            String notes,
            Instant dueAt,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference
    ) {
    }

    public record UpdateRequest(
            WarehouseTaskPriority priority,
            String title,
            String description,
            String notes,
            Instant dueAt,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference
    ) {
    }

    public record AssignRequest(
            @NotNull UUID employeeId,
            String reason
    ) {
    }

    public record CancelRequest(String reason) {
    }

    public record AssignmentResponse(
            UUID id,
            UUID taskId,
            UUID employeeId,
            Instant assignedAt,
            Instant unassignedAt,
            UUID assignedByUserId,
            String reason
    ) {
        public static AssignmentResponse from(WarehouseTaskAssignment a) {
            return new AssignmentResponse(
                    a.getId(),
                    a.getTaskId(),
                    a.getEmployeeId(),
                    a.getAssignedAt(),
                    a.getUnassignedAt(),
                    a.getAssignedByUserId(),
                    a.getReason()
            );
        }
    }

    public record TaskResponse(
            UUID id,
            String number,
            UUID warehouseId,
            WarehouseTaskType taskType,
            WarehouseTaskPriority priority,
            WarehouseTaskStatus status,
            String title,
            String description,
            String notes,
            UUID assigneeEmployeeId,
            UUID teamId,
            Instant dueAt,
            Instant scheduledAt,
            Instant startedAt,
            Instant completedAt,
            UUID completedByUserId,
            Instant cancelledAt,
            String cancelReason,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference,
            UUID productId,
            java.math.BigDecimal qty,
            UUID documentLineId,
            Instant createdAt,
            Instant updatedAt,
            List<AssignmentResponse> assignments
    ) {
        public static TaskResponse from(WarehouseTask t, List<AssignmentResponse> assignments) {
            return new TaskResponse(
                    t.getId(),
                    t.getNumber(),
                    t.getWarehouseId(),
                    t.getTaskType(),
                    t.getPriority(),
                    t.getStatus(),
                    t.getTitle(),
                    t.getDescription(),
                    t.getNotes(),
                    t.getAssigneeEmployeeId(),
                    t.getTeamId(),
                    t.getDueAt(),
                    t.getScheduledAt(),
                    t.getStartedAt(),
                    t.getCompletedAt(),
                    t.getCompletedByUserId(),
                    t.getCancelledAt(),
                    t.getCancelReason(),
                    t.getFromLocationId(),
                    t.getToLocationId(),
                    t.getZoneId(),
                    t.getDocumentType(),
                    t.getDocumentId(),
                    t.getReference(),
                    t.getProductId(),
                    t.getQty(),
                    t.getDocumentLineId(),
                    t.getCreatedAt(),
                    t.getUpdatedAt(),
                    assignments
            );
        }
    }

    public record EmployeeLoadResponse(UUID employeeId, long openTaskCount) {
        public static EmployeeLoadResponse from(EmployeeLoad load) {
            return new EmployeeLoadResponse(load.employeeId(), load.openTaskCount());
        }
    }

    public record WorkloadResponse(
            UUID warehouseId,
            long openCount,
            long assignedCount,
            long inProgressCount,
            long overdueCount,
            long dueSoonCount,
            List<EmployeeLoadResponse> employeeLoads
    ) {
        public static WorkloadResponse from(WorkloadSnapshot s) {
            return new WorkloadResponse(
                    s.warehouseId(),
                    s.openCount(),
                    s.assignedCount(),
                    s.inProgressCount(),
                    s.overdueCount(),
                    s.dueSoonCount(),
                    s.employeeLoads().stream().map(EmployeeLoadResponse::from).toList()
            );
        }
    }

    public record TypeCountResponse(String taskType, long completedCount) {
        public static TypeCountResponse from(TypeCount c) {
            return new TypeCountResponse(c.taskType(), c.completedCount());
        }
    }

    public record ProductivityResponse(
            UUID warehouseId,
            Instant from,
            Instant to,
            long completedToday,
            long completedInRange,
            Double avgCompletionMinutes,
            double completionRate,
            double overdueCompletionRatio,
            List<TypeCountResponse> completedByType
    ) {
        public static ProductivityResponse from(ProductivitySnapshot s) {
            return new ProductivityResponse(
                    s.warehouseId(),
                    s.from(),
                    s.to(),
                    s.completedToday(),
                    s.completedInRange(),
                    s.avgCompletionMinutes(),
                    s.completionRate(),
                    s.overdueCompletionRatio(),
                    s.completedByType().stream().map(TypeCountResponse::from).toList()
            );
        }
    }
}
