package com.company.application.warehouse.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.warehouse.Department;
import com.company.application.warehouse.JobFamily;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionStatus;
import com.company.application.warehouse.SeniorityLevel;
import com.company.application.warehouse.ShiftPattern;
import com.company.application.warehouse.Warehouse;

public record PositionResponse(
        UUID id,
        UUID departmentId,
        String departmentCode,
        String departmentName,
        UUID warehouseId,
        String warehouseCode,
        String code,
        String name,
        PositionStatus status,
        JobFamily jobFamily,
        SeniorityLevel seniorityLevel,
        boolean supervisory,
        boolean requiresForkliftCertification,
        boolean requiresHazmatTraining,
        Integer headcountPlanned,
        ShiftPattern shiftPattern,
        String description,
        Instant createdAt,
        Instant updatedAt
) {
    public static PositionResponse from(Position p) {
        return from(p, null, null);
    }

    public static PositionResponse from(Position p, Department department, Warehouse warehouse) {
        return new PositionResponse(
                p.getId(),
                p.getDepartmentId(),
                department != null ? department.getCode() : null,
                department != null ? department.getName() : null,
                department != null ? department.getWarehouseId() : (warehouse != null ? warehouse.getId() : null),
                warehouse != null ? warehouse.getCode() : null,
                p.getCode(),
                p.getName(),
                p.getStatus(),
                p.getJobFamily(),
                p.getSeniorityLevel(),
                p.isSupervisory(),
                p.isRequiresForkliftCertification(),
                p.isRequiresHazmatTraining(),
                p.getHeadcountPlanned(),
                p.getShiftPattern(),
                p.getDescription(),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }
}
