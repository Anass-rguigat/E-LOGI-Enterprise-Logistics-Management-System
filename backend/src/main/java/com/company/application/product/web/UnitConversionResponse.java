package com.company.application.product.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import com.company.application.product.UnitConversion;
import com.company.application.product.UnitOfMeasure;

public record UnitConversionResponse(
        UUID id,
        UUID fromUomId,
        String fromUomCode,
        String fromUomName,
        UUID toUomId,
        String toUomCode,
        String toUomName,
        BigDecimal factor,
        String description,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static UnitConversionResponse from(UnitConversion c, UnitOfMeasure from, UnitOfMeasure to) {
        return new UnitConversionResponse(
                c.getId(),
                c.getFromUomId(),
                from != null ? from.getCode() : null,
                from != null ? from.getName() : null,
                c.getToUomId(),
                to != null ? to.getCode() : null,
                to != null ? to.getName() : null,
                c.getFactor(),
                c.getDescription(),
                c.isActive(),
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }
}
