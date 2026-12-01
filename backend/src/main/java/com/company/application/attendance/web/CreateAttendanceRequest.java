package com.company.application.attendance.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateAttendanceRequest(
        @NotNull UUID employeeId,
        UUID shiftId,
        @NotNull LocalDate attendanceDate,
        Instant checkInAt,
        Instant checkOutAt,
        String notes,
        @NotBlank String reason
) {
}
