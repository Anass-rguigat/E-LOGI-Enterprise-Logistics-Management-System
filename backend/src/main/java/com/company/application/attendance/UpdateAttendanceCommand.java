package com.company.application.attendance;

import java.time.Instant;
import java.util.UUID;

public record UpdateAttendanceCommand(
        UUID shiftId,
        Instant checkInAt,
        Instant checkOutAt,
        String notes,
        String reason
) {
}
