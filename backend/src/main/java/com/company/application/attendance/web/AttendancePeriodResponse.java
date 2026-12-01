package com.company.application.attendance.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.attendance.AttendancePeriod;
import com.company.application.attendance.PeriodStatus;

public record AttendancePeriodResponse(
        UUID id,
        int year,
        int month,
        PeriodStatus status,
        Instant closedAt,
        UUID closedByUserId,
        String reopenReason,
        Instant reopenedAt,
        UUID reopenedByUserId,
        String summaryJson,
        Instant createdAt,
        Instant updatedAt
) {
    public static AttendancePeriodResponse from(AttendancePeriod p) {
        return new AttendancePeriodResponse(
                p.getId(),
                p.getYear(),
                p.getMonth(),
                p.getStatus(),
                p.getClosedAt(),
                p.getClosedByUserId(),
                p.getReopenReason(),
                p.getReopenedAt(),
                p.getReopenedByUserId(),
                p.getSummaryJson(),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }
}
