package com.company.application.location.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.location.StorageRack;

public record RackResponse(
        UUID id,
        UUID warehouseId,
        UUID zoneId,
        UUID areaId,
        UUID aisleId,
        String code,
        String name,
        boolean active,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static RackResponse from(StorageRack r) {
        return new RackResponse(
                r.getId(),
                r.getWarehouseId(),
                r.getZoneId(),
                r.getAreaId(),
                r.getAisleId(),
                r.getCode(),
                r.getName(),
                r.isActive(),
                r.getNotes(),
                r.getCreatedAt(),
                r.getUpdatedAt()
        );
    }
}
