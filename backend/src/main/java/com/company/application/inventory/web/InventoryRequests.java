package com.company.application.inventory.web;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

import com.company.application.inventory.AllocationStrategy;

public final class InventoryRequests {

    private InventoryRequests() {
    }

    public record ReceiveRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID locationId,
            @NotNull UUID productId,
            @NotNull BigDecimal qty,
            String lotCode,
            LocalDate manufacturedOn,
            LocalDate expiresOn,
            List<String> serialCodes,
            String reason,
            String reference
    ) {
    }

    public record MoveRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID fromLocationId,
            @NotNull UUID toLocationId,
            @NotNull UUID productId,
            UUID lotId,
            @NotNull BigDecimal qty,
            String reason,
            String reference
    ) {
    }

    public record AdjustRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID locationId,
            @NotNull UUID productId,
            UUID lotId,
            @NotNull BigDecimal qtyDelta,
            @NotNull String reason,
            String reference
    ) {
    }

    public record ReserveRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID locationId,
            @NotNull UUID productId,
            UUID lotId,
            @NotNull BigDecimal qty,
            String reference,
            String notes
    ) {
    }

    public record BlockRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID locationId,
            @NotNull UUID productId,
            UUID lotId,
            @NotNull BigDecimal qty,
            Boolean holdLocation,
            String reason,
            String reference
    ) {
    }

    public record UnblockRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID locationId,
            @NotNull UUID productId,
            UUID lotId,
            @NotNull BigDecimal qty,
            Boolean releaseLocation,
            String reason,
            String reference
    ) {
    }

    public record AllocateRequest(
            @NotNull UUID warehouseId,
            @NotNull UUID productId,
            @NotNull BigDecimal qty,
            AllocationStrategy strategy
    ) {
    }
}
