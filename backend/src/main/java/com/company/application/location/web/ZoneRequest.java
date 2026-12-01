package com.company.application.location.web;

import java.math.BigDecimal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.company.application.location.ZoneType;

public record ZoneRequest(
        @Size(max = 32) String code,
        @NotBlank @Size(max = 200) String name,
        ZoneType zoneType,
        Boolean active,
        BigDecimal mapX,
        BigDecimal mapY,
        BigDecimal mapW,
        BigDecimal mapH,
        String notes
) {
}
