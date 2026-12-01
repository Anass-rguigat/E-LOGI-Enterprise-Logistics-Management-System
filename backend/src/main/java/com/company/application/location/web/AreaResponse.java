package com.company.application.location.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.location.StorageArea;

public record AreaResponse(
        UUID id,
        UUID warehouseId,
        UUID zoneId,
        String code,
        String name,
        boolean active,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static AreaResponse from(StorageArea a) {
        return new AreaResponse(
                a.getId(),
                a.getWarehouseId(),
                a.getZoneId(),
                a.getCode(),
                a.getName(),
                a.isActive(),
                a.getNotes(),
                a.getCreatedAt(),
                a.getUpdatedAt()
        );
    }
}
