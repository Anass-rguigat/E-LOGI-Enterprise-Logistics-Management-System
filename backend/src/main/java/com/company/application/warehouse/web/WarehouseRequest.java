package com.company.application.warehouse.web;

import java.math.BigDecimal;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.company.application.warehouse.WarehouseStatus;

public record WarehouseRequest(
        @NotBlank @Size(max = 32) String code,
        @NotBlank @Size(max = 200) String name,
        WarehouseStatus status,
        @Size(max = 200) String addressLine1,
        @Size(max = 200) String addressLine2,
        @Size(max = 100) String city,
        @Size(max = 100) String region,
        @Size(max = 32) String postalCode,
        @Size(max = 2) String countryCode,
        BigDecimal latitude,
        BigDecimal longitude,
        @Size(max = 64) String timezone,
        BigDecimal totalAreaSqm,
        BigDecimal storageCapacityM3,
        Integer dockDoorCount,
        @Size(max = 200) String operatingHours,
        @Size(max = 120) String contactName,
        @Size(max = 320) String contactEmail,
        @Size(max = 40) String contactPhone,
        UUID managerEmployeeId,
        String notes
) {
}
