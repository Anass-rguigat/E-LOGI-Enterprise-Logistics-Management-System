package com.company.application.attendance.web;

import java.time.LocalDate;

public record AttendanceDashboardResponse(
        LocalDate date,
        long total,
        long present,
        long late,
        long absent,
        long incomplete,
        long earlyDeparture,
        long overtime,
        long onLeave,
        long pendingValidation
) {
}
