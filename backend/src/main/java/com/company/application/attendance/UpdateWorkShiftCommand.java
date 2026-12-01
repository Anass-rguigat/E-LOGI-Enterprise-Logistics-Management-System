package com.company.application.attendance;

import java.time.LocalTime;
import java.util.UUID;

public record UpdateWorkShiftCommand(
        UUID warehouseId,
        UUID departmentId,
        UUID positionId,
        String code,
        String name,
        LocalTime startTime,
        LocalTime endTime,
        Integer breakMinutes,
        Integer graceLateMinutes,
        Integer graceEarlyMinutes,
        Boolean crossesMidnight,
        Boolean active,
        String notes
) {
}
