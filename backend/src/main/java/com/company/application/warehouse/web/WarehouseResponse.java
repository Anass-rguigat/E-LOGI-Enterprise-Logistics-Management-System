package com.company.application.warehouse.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import com.company.application.hr.Employee;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseStatus;

public record WarehouseResponse(
        UUID id,
        UUID organisationId,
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
        String managerEmployeeNumber,
        String managerName,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static WarehouseResponse from(Warehouse w) {
        return from(w, null);
    }

    public static WarehouseResponse from(Warehouse w, Employee manager) {
        return new WarehouseResponse(
                w.getId(),
                w.getOrganisationId(),
                w.getCode(),
                w.getName(),
                w.getStatus(),
                w.getAddressLine1(),
                w.getAddressLine2(),
                w.getCity(),
                w.getRegion(),
                w.getPostalCode(),
                w.getCountryCode(),
                w.getLatitude(),
                w.getLongitude(),
                w.getTimezone(),
                w.getTotalAreaSqm(),
                w.getStorageCapacityM3(),
                w.getDockDoorCount(),
                w.getOperatingHours(),
                w.getContactName(),
                w.getContactEmail(),
                w.getContactPhone(),
                w.getManagerEmployeeId(),
                manager != null ? manager.getEmployeeNumber() : null,
                manager != null ? manager.getFirstName() + " " + manager.getLastName() : null,
                w.getNotes(),
                w.getCreatedAt(),
                w.getUpdatedAt()
        );
    }
}
