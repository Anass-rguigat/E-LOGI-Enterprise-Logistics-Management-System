package com.company.application.attendance.web;

import java.time.Instant;
import java.util.UUID;

public record UpdateAttendanceRequest(
        UUID shiftId,
        Instant checkInAt,
        Instant checkOutAt,
        String notes,
        String reason
) {
}
