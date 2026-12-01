package com.company.application.location.web;

import java.math.BigDecimal;

import jakarta.validation.constraints.NotNull;

public record ZoneMapRequest(
        @NotNull BigDecimal mapX,
        @NotNull BigDecimal mapY,
        @NotNull BigDecimal mapW,
        @NotNull BigDecimal mapH
) {
}
