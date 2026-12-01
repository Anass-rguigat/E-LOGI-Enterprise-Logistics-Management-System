package com.company.application.location.web;

import java.math.BigDecimal;

import jakarta.validation.constraints.Size;

import com.company.application.location.LocationStatus;
import com.company.application.location.LocationType;

public record LocationRequest(
        @Size(max = 32) String code,
        @Size(max = 200) String name,
        LocationType locationType,
        LocationStatus status,
        BigDecimal maxWeightKg,
        BigDecimal maxVolumeM3,
        Integer maxQty,
        String notes
) {
}
