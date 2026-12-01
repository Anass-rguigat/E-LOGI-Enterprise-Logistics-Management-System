package com.company.application.logistics.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import com.company.application.logistics.LogisticsHistoryRow;
import com.company.application.logistics.LogisticsIncident;
import com.company.application.logistics.LogisticsIncidentSeverity;
import com.company.application.logistics.LogisticsIncidentStatus;
import com.company.application.logistics.LogisticsRequest;
import com.company.application.logistics.LogisticsRequestLine;
import com.company.application.logistics.LogisticsRequestStatus;
import com.company.application.logistics.LogisticsRequestType;
import com.company.application.logistics.LogisticsTeam;
import com.company.application.logistics.LogisticsTeamMember;
import com.company.application.task.WarehouseTask;
import com.company.application.task.WarehouseTaskPriority;
import com.company.application.task.WarehouseTaskStatus;
import com.company.application.task.WarehouseTaskType;

public final class LogisticsDtos {

    private LogisticsDtos() {
    }

    public record CreateTeamRequest(
            @NotNull UUID organisationId,
            UUID warehouseId,
            String code,
            @NotBlank String name,
            Boolean active,
            String notes
    ) {
    }

    public record UpdateTeamRequest(
            UUID warehouseId,
            String code,
            String name,
            Boolean active,
            String notes
    ) {
    }

    public record AddMemberRequest(@NotNull UUID employeeId) {
    }

    public record TeamResponse(
            UUID id,
            UUID organisationId,
            UUID warehouseId,
            String code,
            String name,
            boolean active,
            String notes,
            Instant createdAt,
            Instant updatedAt,
            List<MemberResponse> members
    ) {
        static TeamResponse from(LogisticsTeam t, List<LogisticsTeamMember> members) {
            return new TeamResponse(
                    t.getId(),
                    t.getOrganisationId(),
                    t.getWarehouseId(),
                    t.getCode(),
                    t.getName(),
                    t.isActive(),
                    t.getNotes(),
                    t.getCreatedAt(),
                    t.getUpdatedAt(),
                    members.stream().map(MemberResponse::from).toList()
            );
        }
    }

    public record MemberResponse(UUID id, UUID teamId, UUID employeeId, Instant createdAt) {
        static MemberResponse from(LogisticsTeamMember m) {
            return new MemberResponse(m.getId(), m.getTeamId(), m.getEmployeeId(), m.getCreatedAt());
        }
    }

    public record CreateRequestBody(
            @NotNull LogisticsRequestType requestType,
            WarehouseTaskPriority priority,
            @NotBlank String title,
            String notes,
            @NotNull UUID warehouseId,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID departmentId,
            UUID fromLocationId,
            UUID toLocationId,
            Instant scheduledAt,
            Instant dueAt
    ) {
    }

    public record UpdateRequestBody(
            WarehouseTaskPriority priority,
            String title,
            String notes,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID departmentId,
            UUID fromLocationId,
            UUID toLocationId,
            Instant scheduledAt,
            Instant dueAt
    ) {
    }

    public record LineRequest(
            @NotNull UUID productId,
            @NotNull @Positive BigDecimal qty,
            String lotHint,
            String serialHint,
            UUID fromLocationId,
            UUID toLocationId,
            String notes
    ) {
    }

    public record AssignRequest(UUID employeeId, UUID teamId) {
    }

    public record CancelRequest(String reason) {
    }

    public record RescheduleRequest(
            @NotNull Instant scheduledAt,
            @NotNull Instant dueAt
    ) {
    }

    public record IncidentCreateRequest(
            LogisticsIncidentSeverity severity,
            @NotBlank String title,
            String description,
            UUID assigneeEmployeeId
    ) {
    }

    public record IncidentAssignRequest(@NotNull UUID employeeId) {
    }

    public record IncidentEscalateRequest(String reason) {
    }

    public record IncidentResolveRequest(String resolutionNotes) {
    }

    public record LineResponse(
            UUID id,
            UUID requestId,
            int lineNo,
            UUID productId,
            BigDecimal qty,
            String lotHint,
            String serialHint,
            UUID fromLocationId,
            UUID toLocationId,
            String notes,
            UUID spawnedTaskId,
            Instant stockPostedAt
    ) {
        static LineResponse from(LogisticsRequestLine l) {
            return new LineResponse(
                    l.getId(),
                    l.getRequestId(),
                    l.getLineNo(),
                    l.getProductId(),
                    l.getQty(),
                    l.getLotHint(),
                    l.getSerialHint(),
                    l.getFromLocationId(),
                    l.getToLocationId(),
                    l.getNotes(),
                    l.getSpawnedTaskId(),
                    l.getStockPostedAt()
            );
        }
    }

    public record LinkedTaskResponse(
            UUID id,
            String number,
            WarehouseTaskType taskType,
            WarehouseTaskPriority priority,
            WarehouseTaskStatus status,
            String title,
            UUID assigneeEmployeeId,
            UUID teamId,
            Instant dueAt,
            Instant scheduledAt,
            UUID productId,
            BigDecimal qty,
            UUID documentLineId
    ) {
        static LinkedTaskResponse from(WarehouseTask t) {
            return new LinkedTaskResponse(
                    t.getId(),
                    t.getNumber(),
                    t.getTaskType(),
                    t.getPriority(),
                    t.getStatus(),
                    t.getTitle(),
                    t.getAssigneeEmployeeId(),
                    t.getTeamId(),
                    t.getDueAt(),
                    t.getScheduledAt(),
                    t.getProductId(),
                    t.getQty(),
                    t.getDocumentLineId()
            );
        }
    }

    public record TimelineEventResponse(
            UUID id,
            String eventType,
            String message,
            UUID actorUserId,
            java.util.Map<String, Object> metadata,
            Instant createdAt
    ) {
        static TimelineEventResponse from(com.company.application.logistics.LogisticsRequestEvent e) {
            return new TimelineEventResponse(
                    e.getId(),
                    e.getEventType(),
                    e.getMessage(),
                    e.getActorUserId(),
                    e.getMetadata(),
                    e.getCreatedAt()
            );
        }
    }

    public record IncidentResponse(
            UUID id,
            UUID requestId,
            String requestNumber,
            String number,
            LogisticsIncidentSeverity severity,
            LogisticsIncidentStatus status,
            String title,
            String description,
            UUID reportedByUserId,
            UUID assigneeEmployeeId,
            Instant escalatedAt,
            UUID escalatedByUserId,
            String escalateReason,
            Instant resolvedAt,
            UUID resolvedByUserId,
            String resolutionNotes,
            Instant createdAt
    ) {
        public static IncidentResponse from(LogisticsIncident i) {
            return from(i, null);
        }

        public static IncidentResponse from(LogisticsIncident i, String requestNumber) {
            return new IncidentResponse(
                    i.getId(),
                    i.getRequestId(),
                    requestNumber,
                    i.getNumber(),
                    i.getSeverity(),
                    i.getStatus(),
                    i.getTitle(),
                    i.getDescription(),
                    i.getReportedByUserId(),
                    i.getAssigneeEmployeeId(),
                    i.getEscalatedAt(),
                    i.getEscalatedByUserId(),
                    i.getEscalateReason(),
                    i.getResolvedAt(),
                    i.getResolvedByUserId(),
                    i.getResolutionNotes(),
                    i.getCreatedAt()
            );
        }
    }

    public record RequestResponse(
            UUID id,
            String number,
            LogisticsRequestType requestType,
            WarehouseTaskPriority priority,
            LogisticsRequestStatus status,
            String title,
            String notes,
            String reference,
            UUID warehouseId,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID departmentId,
            UUID fromLocationId,
            UUID toLocationId,
            UUID teamId,
            UUID assigneeEmployeeId,
            Instant scheduledAt,
            Instant dueAt,
            Instant tasksSpawnedAt,
            Instant delayNotifiedAt,
            Instant validatedAt,
            Instant approvedAt,
            Instant completedAt,
            Instant cancelledAt,
            String cancelReason,
            Instant createdAt,
            Instant updatedAt,
            long tasksTotal,
            long tasksDone,
            long tasksCancelled,
            int progressPercent,
            List<LineResponse> lines,
            List<LinkedTaskResponse> tasks,
            List<IncidentResponse> incidents
    ) {
        static RequestResponse from(
                LogisticsRequest r,
                List<LogisticsRequestLine> lines,
                List<WarehouseTask> tasks,
                List<LogisticsIncident> incidents
        ) {
            long total = tasks.size();
            long done = tasks.stream().filter(t -> t.getStatus() == WarehouseTaskStatus.DONE).count();
            long cancelled = tasks.stream()
                    .filter(t -> t.getStatus() == WarehouseTaskStatus.CANCELLED)
                    .count();
            long denom = total - cancelled;
            int percent = denom <= 0 ? 0 : (int) Math.round((done * 100.0) / denom);
            return new RequestResponse(
                    r.getId(),
                    r.getNumber(),
                    r.getRequestType(),
                    r.getPriority(),
                    r.getStatus(),
                    r.getTitle(),
                    r.getNotes(),
                    r.getReference(),
                    r.getWarehouseId(),
                    r.getFromWarehouseId(),
                    r.getToWarehouseId(),
                    r.getDepartmentId(),
                    r.getFromLocationId(),
                    r.getToLocationId(),
                    r.getTeamId(),
                    r.getAssigneeEmployeeId(),
                    r.getScheduledAt(),
                    r.getDueAt(),
                    r.getTasksSpawnedAt(),
                    r.getDelayNotifiedAt(),
                    r.getValidatedAt(),
                    r.getApprovedAt(),
                    r.getCompletedAt(),
                    r.getCancelledAt(),
                    r.getCancelReason(),
                    r.getCreatedAt(),
                    r.getUpdatedAt(),
                    total,
                    done,
                    cancelled,
                    percent,
                    lines.stream().map(LineResponse::from).toList(),
                    tasks.stream().map(LinkedTaskResponse::from).toList(),
                    incidents.stream().map(IncidentResponse::from).toList()
            );
        }

        static RequestResponse summary(LogisticsRequest r) {
            return from(r, List.of(), List.of(), List.of());
        }
    }

    public record HistoryEventResponse(
            UUID eventId,
            UUID requestId,
            String requestNumber,
            String requestTitle,
            LogisticsRequestStatus requestStatus,
            UUID warehouseId,
            String eventType,
            String message,
            UUID actorUserId,
            Instant createdAt
    ) {
        static HistoryEventResponse from(LogisticsHistoryRow row) {
            return new HistoryEventResponse(
                    row.eventId(),
                    row.requestId(),
                    row.requestNumber(),
                    row.requestTitle(),
                    row.requestStatus(),
                    row.warehouseId(),
                    row.eventType(),
                    row.message(),
                    row.actorUserId(),
                    row.createdAt()
            );
        }
    }

    public record TeamLoadResponse(
            UUID teamId,
            long openCount,
            double estimatedHours,
            double capacityHours,
            double utilizationPercent
    ) {
    }

    public record EmployeeLoadResponse(
            UUID employeeId,
            long openCount,
            double estimatedHours,
            double capacityHours,
            double utilizationPercent
    ) {
    }

    public record DashboardResponse(
            UUID warehouseId,
            long draftCount,
            long validatedCount,
            long approvedCount,
            long inProgressCount,
            long awaitingValidationCount,
            long completedCount,
            long cancelledCount,
            long delayedCount,
            long openIncidentCount,
            List<TeamLoadResponse> teamLoads,
            List<EmployeeLoadResponse> employeeLoads
    ) {
    }
}
