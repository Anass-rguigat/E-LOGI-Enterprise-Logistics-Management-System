package com.company.application.location.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import com.company.application.location.StorageZone;
import com.company.application.location.ZoneType;

public record ZoneResponse(
        UUID id,
        UUID warehouseId,
        String code,
        String name,
        ZoneType zoneType,
        boolean active,
        BigDecimal mapX,
        BigDecimal mapY,
        BigDecimal mapW,
        BigDecimal mapH,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static ZoneResponse from(StorageZone z) {
        return new ZoneResponse(
                z.getId(),
                z.getWarehouseId(),
                z.getCode(),
                z.getName(),
                z.getZoneType(),
                z.isActive(),
                z.getMapX(),
                z.getMapY(),
                z.getMapW(),
                z.getMapH(),
                z.getNotes(),
                z.getCreatedAt(),
                z.getUpdatedAt()
        );
    }
}
