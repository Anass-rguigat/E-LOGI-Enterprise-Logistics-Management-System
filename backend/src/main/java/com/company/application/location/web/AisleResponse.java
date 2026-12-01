package com.company.application.location.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.location.StorageAisle;

public record AisleResponse(
        UUID id,
        UUID warehouseId,
        UUID zoneId,
        UUID areaId,
        String code,
        String name,
        boolean active,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static AisleResponse from(StorageAisle a) {
        return new AisleResponse(
                a.getId(),
                a.getWarehouseId(),
                a.getZoneId(),
                a.getAreaId(),
                a.getCode(),
                a.getName(),
                a.isActive(),
                a.getNotes(),
                a.getCreatedAt(),
                a.getUpdatedAt()
        );
    }
}
