package com.company.application.attendance.web;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

import com.company.application.attendance.WorkShift;

public record WorkShiftResponse(
        UUID id,
        UUID warehouseId,
        UUID departmentId,
        UUID positionId,
        String warehouseCode,
        String departmentCode,
        String positionCode,
        String code,
        String name,
        LocalTime startTime,
        LocalTime endTime,
        int breakMinutes,
        int graceLateMinutes,
        int graceEarlyMinutes,
        boolean crossesMidnight,
        boolean active,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static WorkShiftResponse from(
            WorkShift s,
            String warehouseCode,
            String departmentCode,
            String positionCode
    ) {
        return new WorkShiftResponse(
                s.getId(),
                s.getWarehouseId(),
                s.getDepartmentId(),
                s.getPositionId(),
                warehouseCode,
                departmentCode,
                positionCode,
                s.getCode(),
                s.getName(),
                s.getStartTime(),
                s.getEndTime(),
                s.getBreakMinutes(),
                s.getGraceLateMinutes(),
                s.getGraceEarlyMinutes(),
                s.isCrossesMidnight(),
                s.isActive(),
                s.getNotes(),
                s.getCreatedAt(),
                s.getUpdatedAt()
        );
    }

    public static WorkShiftResponse from(WorkShift s) {
        return from(s, null, null, null);
    }
}
