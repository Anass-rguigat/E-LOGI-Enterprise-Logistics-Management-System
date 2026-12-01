package com.company.application.count.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

import com.company.application.count.CountAssignmentRole;
import com.company.application.count.CountAssignmentStatus;
import com.company.application.count.CountDiscrepancyType;
import com.company.application.count.InventoryCount;
import com.company.application.count.InventoryCountAssignment;
import com.company.application.count.InventoryCountLine;
import com.company.application.count.InventoryCountMode;
import com.company.application.count.InventoryCountScope;
import com.company.application.count.InventoryCountStatus;

public final class InventoryCountDtos {

    private InventoryCountDtos() {
    }

    public record CreateRequest(
            @NotNull UUID warehouseId,
            @NotNull InventoryCountScope countScope,
            @NotNull InventoryCountMode countMode,
            Boolean blindCount,
            UUID scopeZoneId,
            String notes
    ) {
    }

    public record UpdateRequest(
            String notes,
            Boolean blindCount,
            UUID scopeZoneId
    ) {
    }

    public record GenerateLinesRequest(
            List<UUID> productIds,
            List<UUID> locationIds
    ) {
    }

    public record CountLineRequest(
            @NotNull BigDecimal countedQty,
            String serialCodes,
            String notes,
            UUID countedByEmployeeId
    ) {
    }

    public record ManualLineRequest(
            @NotNull UUID productId,
            @NotNull UUID locationId,
            UUID lotId,
            BigDecimal systemQty
    ) {
    }

    public record AssignRequest(
            @NotNull UUID employeeId,
            CountAssignmentRole role,
            UUID locationId,
            UUID zoneId
    ) {
    }

    public record CancelRequest(String reason) {
    }

    public record LineResponse(
            UUID id,
            UUID countId,
            int lineNo,
            UUID productId,
            UUID locationId,
            UUID lotId,
            BigDecimal systemQty,
            BigDecimal countedQty,
            BigDecimal varianceQty,
            CountDiscrepancyType discrepancyType,
            String serialCodes,
            UUID assignedEmployeeId,
            Instant countedAt,
            UUID countedByEmployeeId,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static LineResponse from(InventoryCountLine l, boolean hideSystem) {
            return new LineResponse(
                    l.getId(),
                    l.getCountId(),
                    l.getLineNo(),
                    l.getProductId(),
                    l.getLocationId(),
                    l.getLotId(),
                    hideSystem ? null : l.getSystemQty(),
                    l.getCountedQty(),
                    hideSystem ? null : l.getVarianceQty(),
                    hideSystem ? null : l.getDiscrepancyType(),
                    l.getSerialCodes(),
                    l.getAssignedEmployeeId(),
                    l.getCountedAt(),
                    l.getCountedByEmployeeId(),
                    l.getNotes(),
                    l.getCreatedAt(),
                    l.getUpdatedAt()
            );
        }
    }

    public record AssignmentResponse(
            UUID id,
            UUID countId,
            UUID employeeId,
            CountAssignmentRole role,
            UUID locationId,
            UUID zoneId,
            CountAssignmentStatus status,
            Instant assignedAt,
            Instant completedAt
    ) {
        public static AssignmentResponse from(InventoryCountAssignment a) {
            return new AssignmentResponse(
                    a.getId(),
                    a.getCountId(),
                    a.getEmployeeId(),
                    a.getRole(),
                    a.getLocationId(),
                    a.getZoneId(),
                    a.getStatus(),
                    a.getAssignedAt(),
                    a.getCompletedAt()
            );
        }
    }

    public record CountResponse(
            UUID id,
            String number,
            UUID warehouseId,
            InventoryCountScope countScope,
            InventoryCountMode countMode,
            boolean blindCount,
            InventoryCountStatus status,
            UUID scopeZoneId,
            Instant frozenAt,
            String notes,
            Instant validatedAt,
            Instant approvedAt,
            Instant postedAt,
            Instant cancelledAt,
            String cancelReason,
            Instant createdAt,
            Instant updatedAt,
            List<LineResponse> lines,
            List<AssignmentResponse> assignments
    ) {
        public static CountResponse from(
                InventoryCount c,
                List<LineResponse> lines,
                List<AssignmentResponse> assignments
        ) {
            return new CountResponse(
                    c.getId(),
                    c.getNumber(),
                    c.getWarehouseId(),
                    c.getCountScope(),
                    c.getCountMode(),
                    c.isBlindCount(),
                    c.getStatus(),
                    c.getScopeZoneId(),
                    c.getFrozenAt(),
                    c.getNotes(),
                    c.getValidatedAt(),
                    c.getApprovedAt(),
                    c.getPostedAt(),
                    c.getCancelledAt(),
                    c.getCancelReason(),
                    c.getCreatedAt(),
                    c.getUpdatedAt(),
                    lines,
                    assignments
            );
        }
    }
}
