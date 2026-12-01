package com.company.application.product.web;

import java.math.BigDecimal;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

public record UnitConversionRequest(
        @NotNull UUID fromUomId,
        @NotNull UUID toUomId,
        @NotNull BigDecimal factor,
        String description,
        Boolean active
) {
}
