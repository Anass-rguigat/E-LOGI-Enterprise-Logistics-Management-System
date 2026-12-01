package com.company.application.inventory.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.inventory.AllocationStrategy;
import com.company.application.inventory.InventoryCommands.AllocationLine;
import com.company.application.inventory.InventoryCommands.ValuationLine;
import com.company.application.inventory.StockAlert;
import com.company.application.inventory.StockAlertSeverity;
import com.company.application.inventory.StockAlertType;
import com.company.application.inventory.StockBalance;
import com.company.application.inventory.StockLot;
import com.company.application.inventory.StockLotStatus;
import com.company.application.inventory.StockMovement;
import com.company.application.inventory.StockMovementType;
import com.company.application.inventory.StockReservation;
import com.company.application.inventory.StockReservationStatus;
import com.company.application.inventory.StockSerial;
import com.company.application.inventory.StockSerialStatus;

public final class InventoryResponses {

    private InventoryResponses() {
    }

    public record BalanceResponse(
            UUID id,
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qtyOnHand,
            BigDecimal qtyReserved,
            BigDecimal qtyBlocked,
            BigDecimal qtyAvailable,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static BalanceResponse from(StockBalance b) {
            return new BalanceResponse(
                    b.getId(),
                    b.getWarehouseId(),
                    b.getLocationId(),
                    b.getProductId(),
                    b.getLotId(),
                    b.getQtyOnHand(),
                    b.getQtyReserved(),
                    b.getQtyBlocked(),
                    b.available(),
                    b.getCreatedAt(),
                    b.getUpdatedAt()
            );
        }
    }

    public record LotResponse(
            UUID id,
            UUID productId,
            String lotCode,
            LocalDate manufacturedOn,
            LocalDate expiresOn,
            StockLotStatus status,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static LotResponse from(StockLot lot) {
            return new LotResponse(
                    lot.getId(),
                    lot.getProductId(),
                    lot.getLotCode(),
                    lot.getManufacturedOn(),
                    lot.getExpiresOn(),
                    lot.getStatus(),
                    lot.getNotes(),
                    lot.getCreatedAt(),
                    lot.getUpdatedAt()
            );
        }
    }

    public record SerialResponse(
            UUID id,
            UUID productId,
            UUID lotId,
            String serialCode,
            StockSerialStatus status,
            UUID locationId,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static SerialResponse from(StockSerial s) {
            return new SerialResponse(
                    s.getId(),
                    s.getProductId(),
                    s.getLotId(),
                    s.getSerialCode(),
                    s.getStatus(),
                    s.getLocationId(),
                    s.getNotes(),
                    s.getCreatedAt(),
                    s.getUpdatedAt()
            );
        }
    }

    public record MovementResponse(
            UUID id,
            StockMovementType movementType,
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            UUID serialId,
            UUID fromLocationId,
            UUID toLocationId,
            BigDecimal qty,
            String reason,
            String reference,
            String documentType,
            UUID documentId,
            UUID createdByUserId,
            UUID createdByEmployeeId,
            Instant createdAt
    ) {
        public static MovementResponse from(StockMovement m) {
            return new MovementResponse(
                    m.getId(),
                    m.getMovementType(),
                    m.getWarehouseId(),
                    m.getProductId(),
                    m.getLotId(),
                    m.getSerialId(),
                    m.getFromLocationId(),
                    m.getToLocationId(),
                    m.getQty(),
                    m.getReason(),
                    m.getReference(),
                    m.getDocumentType(),
                    m.getDocumentId(),
                    m.getCreatedByUserId(),
                    m.getCreatedByEmployeeId(),
                    m.getCreatedAt()
            );
        }
    }

    public record ReservationResponse(
            UUID id,
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            UUID balanceId,
            BigDecimal qty,
            StockReservationStatus status,
            String reference,
            String notes,
            Instant createdAt,
            Instant updatedAt,
            Instant releasedAt
    ) {
        public static ReservationResponse from(StockReservation r) {
            return new ReservationResponse(
                    r.getId(),
                    r.getWarehouseId(),
                    r.getLocationId(),
                    r.getProductId(),
                    r.getLotId(),
                    r.getBalanceId(),
                    r.getQty(),
                    r.getStatus(),
                    r.getReference(),
                    r.getNotes(),
                    r.getCreatedAt(),
                    r.getUpdatedAt(),
                    r.getReleasedAt()
            );
        }
    }

    public record AlertResponse(
            UUID id,
            StockAlertType alertType,
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            String message,
            StockAlertSeverity severity,
            boolean acknowledged,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static AlertResponse from(StockAlert a) {
            return new AlertResponse(
                    a.getId(),
                    a.getAlertType(),
                    a.getWarehouseId(),
                    a.getProductId(),
                    a.getLotId(),
                    a.getMessage(),
                    a.getSeverity(),
                    a.isAcknowledged(),
                    a.getCreatedAt(),
                    a.getUpdatedAt()
            );
        }
    }

    public record AllocationResponse(
            AllocationStrategy strategy,
            java.util.List<AllocationLine> lines
    ) {
    }

    public record ValuationResponse(
            java.util.List<ValuationLine> lines,
            BigDecimal totalValue
    ) {
    }
}
