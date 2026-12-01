package com.company.application.product.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.product.UnitOfMeasure;

public record UnitOfMeasureResponse(
        UUID id,
        String code,
        String name,
        String description,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static UnitOfMeasureResponse from(UnitOfMeasure u) {
        return new UnitOfMeasureResponse(
                u.getId(), u.getCode(), u.getName(), u.getDescription(), u.isActive(),
                u.getCreatedAt(), u.getUpdatedAt()
        );
    }
}
