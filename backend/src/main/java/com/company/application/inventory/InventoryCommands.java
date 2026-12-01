package com.company.application.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class InventoryCommands {

    private InventoryCommands() {
    }

    public record ReceiveCommand(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            BigDecimal qty,
            String lotCode,
            LocalDate manufacturedOn,
            LocalDate expiresOn,
            List<String> serialCodes,
            String reason,
            String reference,
            UUID actorUserId,
            String documentType,
            UUID documentId
    ) {
        public ReceiveCommand(
                UUID warehouseId,
                UUID locationId,
                UUID productId,
                BigDecimal qty,
                String lotCode,
                LocalDate manufacturedOn,
                LocalDate expiresOn,
                List<String> serialCodes,
                String reason,
                String reference,
                UUID actorUserId
        ) {
            this(warehouseId, locationId, productId, qty, lotCode, manufacturedOn, expiresOn,
                    serialCodes, reason, reference, actorUserId, null, null);
        }
    }

    public record ReverseReceiptCommand(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId,
            String documentType,
            UUID documentId
    ) {
    }

    public record MoveCommand(
            UUID warehouseId,
            UUID fromLocationId,
            UUID toLocationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId,
            StockMovementType ledgerType,
            String documentType,
            UUID documentId
    ) {
        public MoveCommand(
                UUID warehouseId,
                UUID fromLocationId,
                UUID toLocationId,
                UUID productId,
                UUID lotId,
                BigDecimal qty,
                String reason,
                String reference,
                UUID actorUserId
        ) {
            this(warehouseId, fromLocationId, toLocationId, productId, lotId, qty,
                    reason, reference, actorUserId, StockMovementType.MOVE, null, null);
        }
    }

    public record TransferCommand(
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID fromLocationId,
            UUID toLocationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId,
            String documentType,
            UUID documentId
    ) {
    }

    public record ReverseMoveCommand(
            UUID warehouseId,
            UUID fromLocationId,
            UUID toLocationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId,
            StockMovementType ledgerType,
            String documentType,
            UUID documentId
    ) {
    }

    public record AdjustCommand(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qtyDelta,
            String reason,
            String reference,
            UUID actorUserId,
            String documentType,
            UUID documentId
    ) {
        public AdjustCommand(
                UUID warehouseId,
                UUID locationId,
                UUID productId,
                UUID lotId,
                BigDecimal qtyDelta,
                String reason,
                String reference,
                UUID actorUserId
        ) {
            this(warehouseId, locationId, productId, lotId, qtyDelta, reason, reference,
                    actorUserId, null, null);
        }
    }

    public record ReserveCommand(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            String reference,
            String notes,
            UUID actorUserId
    ) {
    }

    public record BlockCommand(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            boolean holdLocation,
            String reason,
            String reference,
            UUID actorUserId
    ) {
    }

    public record AllocateCommand(
            UUID warehouseId,
            UUID productId,
            BigDecimal qty,
            AllocationStrategy strategy
    ) {
    }

    public record AllocationLine(
            UUID balanceId,
            UUID locationId,
            UUID lotId,
            BigDecimal availableQty,
            BigDecimal allocatedQty
    ) {
    }

    public record ValuationLine(
            UUID warehouseId,
            UUID productId,
            String productSku,
            String productName,
            BigDecimal qtyOnHand,
            BigDecimal standardCost,
            String currency,
            BigDecimal value
    ) {
    }
}
