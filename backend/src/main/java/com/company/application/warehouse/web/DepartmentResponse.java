package com.company.application.warehouse.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentFunctionType;
import com.company.application.warehouse.DepartmentStatus;
import com.company.application.warehouse.Warehouse;

public record DepartmentResponse(
        UUID id,
        UUID warehouseId,
        String warehouseCode,
        String warehouseName,
        String code,
        String name,
        DepartmentStatus status,
        DepartmentFunctionType functionType,
        String floorZone,
        String costCenter,
        String managerTitle,
        Integer headcountTarget,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static DepartmentResponse from(Department d) {
        return from(d, null);
    }

    public static DepartmentResponse from(Department d, Warehouse warehouse) {
        return new DepartmentResponse(
                d.getId(),
                d.getWarehouseId(),
                warehouse != null ? warehouse.getCode() : null,
                warehouse != null ? warehouse.getName() : null,
                d.getCode(),
                d.getName(),
                d.getStatus(),
                d.getFunctionType(),
                d.getFloorZone(),
                d.getCostCenter(),
                d.getManagerTitle(),
                d.getHeadcountTarget(),
                d.getNotes(),
                d.getCreatedAt(),
                d.getUpdatedAt()
        );
    }
}
