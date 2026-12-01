package com.company.application.location.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import com.company.application.location.LocationStatus;
import com.company.application.location.LocationType;
import com.company.application.location.StorageLocation;

public record LocationResponse(
        UUID id,
        UUID warehouseId,
        UUID shelfId,
        String code,
        String fullCode,
        String barcode,
        String name,
        LocationType locationType,
        LocationStatus status,
        BigDecimal maxWeightKg,
        BigDecimal maxVolumeM3,
        Integer maxQty,
        BigDecimal currentWeightKg,
        BigDecimal currentVolumeM3,
        Integer currentQty,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static LocationResponse from(StorageLocation loc) {
        return new LocationResponse(
                loc.getId(),
                loc.getWarehouseId(),
                loc.getShelfId(),
                loc.getCode(),
                loc.getFullCode(),
                loc.getBarcode(),
                loc.getName(),
                loc.getLocationType(),
                loc.getStatus(),
                loc.getMaxWeightKg(),
                loc.getMaxVolumeM3(),
                loc.getMaxQty(),
                loc.getCurrentWeightKg(),
                loc.getCurrentVolumeM3(),
                loc.getCurrentQty(),
                loc.getNotes(),
                loc.getCreatedAt(),
                loc.getUpdatedAt()
        );
    }
}
