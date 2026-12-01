package com.company.application.attendance.web;

import java.time.LocalTime;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record WorkShiftRequest(
        @NotNull UUID warehouseId,
        UUID departmentId,
        UUID positionId,
        @Size(max = 64) String code,
        @NotBlank @Size(max = 200) String name,
        @NotNull LocalTime startTime,
        @NotNull LocalTime endTime,
        Integer breakMinutes,
        Integer graceLateMinutes,
        Integer graceEarlyMinutes,
        Boolean crossesMidnight,
        Boolean active,
        String notes
) {
}
