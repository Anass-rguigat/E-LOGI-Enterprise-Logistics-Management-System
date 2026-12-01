package com.company.application.location.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.location.StorageShelf;

public record ShelfResponse(
        UUID id,
        UUID warehouseId,
        UUID rackId,
        String code,
        String name,
        Integer levelNo,
        boolean active,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static ShelfResponse from(StorageShelf s) {
        return new ShelfResponse(
                s.getId(),
                s.getWarehouseId(),
                s.getRackId(),
                s.getCode(),
                s.getName(),
                s.getLevelNo(),
                s.isActive(),
                s.getNotes(),
                s.getCreatedAt(),
                s.getUpdatedAt()
        );
    }
}
