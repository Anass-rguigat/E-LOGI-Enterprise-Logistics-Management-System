package com.company.application.attendance.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.attendance.AttendanceCorrection;
import com.company.application.attendance.AttendanceRecord;
import com.company.application.attendance.CorrectionStatus;
import com.company.application.hr.Employee;

public record AttendanceCorrectionResponse(
        UUID id,
        UUID attendanceId,
        LocalDate attendanceDate,
        UUID employeeId,
        String employeeNumber,
        String employeeName,
        Instant requestedCheckInAt,
        Instant requestedCheckOutAt,
        Instant originalCheckInAt,
        Instant originalCheckOutAt,
        String reason,
        CorrectionStatus status,
        String reviewerComment,
        UUID requestedByUserId,
        UUID reviewedByUserId,
        Instant reviewedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static AttendanceCorrectionResponse from(
            AttendanceCorrection c,
            AttendanceRecord record,
            Employee employee
    ) {
        return new AttendanceCorrectionResponse(
                c.getId(),
                c.getAttendanceId(),
                record == null ? null : record.getAttendanceDate(),
                record == null ? null : record.getEmployeeId(),
                employee == null ? null : employee.getEmployeeNumber(),
                employee == null ? null : employee.getFirstName() + " " + employee.getLastName(),
                c.getRequestedCheckInAt(),
                c.getRequestedCheckOutAt(),
                c.getOriginalCheckInAt(),
                c.getOriginalCheckOutAt(),
                c.getReason(),
                c.getStatus(),
                c.getReviewerComment(),
                c.getRequestedByUserId(),
                c.getReviewedByUserId(),
                c.getReviewedAt(),
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }
}
