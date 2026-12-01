package com.company.application.warehouse;

import java.math.BigDecimal;
import java.util.UUID;

public record UpdateWarehouseCommand(
        String code,
        String name,
        WarehouseStatus status,
        String addressLine1,
        String addressLine2,
        String city,
        String region,
        String postalCode,
        String countryCode,
        BigDecimal latitude,
        BigDecimal longitude,
        String timezone,
        BigDecimal totalAreaSqm,
        BigDecimal storageCapacityM3,
        Integer dockDoorCount,
        String operatingHours,
        String contactName,
        String contactEmail,
        String contactPhone,
        UUID managerEmployeeId,
        String notes
) implements WarehouseWritable {
}
