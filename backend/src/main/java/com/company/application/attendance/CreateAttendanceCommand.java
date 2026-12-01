package com.company.application.attendance;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record CreateAttendanceCommand(
        UUID employeeId,
        UUID shiftId,
        LocalDate attendanceDate,
        Instant checkInAt,
        Instant checkOutAt,
        String notes,
        String reason
) {
}
