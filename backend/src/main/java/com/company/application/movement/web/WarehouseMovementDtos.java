package com.company.application.movement.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

import com.company.application.movement.WarehouseMovement;
import com.company.application.movement.WarehouseMovementLine;
import com.company.application.movement.WarehouseMovementStatus;
import com.company.application.movement.WarehouseMovementType;

public final class WarehouseMovementDtos {

    private WarehouseMovementDtos() {
    }

    public record CreateRequest(
            @NotNull WarehouseMovementType movementType,
            @NotNull UUID fromWarehouseId,
            UUID toWarehouseId,
            @NotNull String reason,
            String reference,
            String notes
    ) {
    }

    public record UpdateRequest(String reason, String reference, String notes) {
    }

    public record LineRequest(
            UUID lineId,
            @NotNull UUID productId,
            UUID lotId,
            @NotNull UUID fromLocationId,
            @NotNull UUID toLocationId,
            @NotNull BigDecimal qty,
            String serialCodes,
            String notes
    ) {
    }

    public record CancelRequest(String reason) {
    }

    public record LineResponse(
            UUID id,
            UUID movementId,
            int lineNo,
            UUID productId,
            UUID lotId,
            UUID fromLocationId,
            UUID toLocationId,
            BigDecimal qty,
            String serialCodes,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static LineResponse from(WarehouseMovementLine l) {
            return new LineResponse(
                    l.getId(), l.getMovementId(), l.getLineNo(), l.getProductId(), l.getLotId(),
                    l.getFromLocationId(), l.getToLocationId(), l.getQty(),
                    l.getSerialCodes(), l.getNotes(), l.getCreatedAt(), l.getUpdatedAt());
        }
    }

    public record MovementResponse(
            UUID id,
            String number,
            WarehouseMovementType movementType,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            WarehouseMovementStatus status,
            String reason,
            String reference,
            String notes,
            Instant validatedAt,
            UUID validatedByUserId,
            Instant approvedAt,
            UUID approvedByUserId,
            Instant postedAt,
            UUID postedByUserId,
            Instant cancelledAt,
            UUID cancelledByUserId,
            String cancelReason,
            UUID createdByUserId,
            Instant createdAt,
            Instant updatedAt,
            List<LineResponse> lines
    ) {
        public static MovementResponse from(WarehouseMovement m, List<WarehouseMovementLine> lines) {
            return new MovementResponse(
                    m.getId(), m.getNumber(), m.getMovementType(),
                    m.getFromWarehouseId(), m.getToWarehouseId(), m.getStatus(),
                    m.getReason(), m.getReference(), m.getNotes(),
                    m.getValidatedAt(), m.getValidatedByUserId(),
                    m.getApprovedAt(), m.getApprovedByUserId(),
                    m.getPostedAt(), m.getPostedByUserId(),
                    m.getCancelledAt(), m.getCancelledByUserId(), m.getCancelReason(),
                    m.getCreatedByUserId(), m.getCreatedAt(), m.getUpdatedAt(),
                    lines == null ? List.of() : lines.stream().map(LineResponse::from).toList()
            );
        }
    }
}
