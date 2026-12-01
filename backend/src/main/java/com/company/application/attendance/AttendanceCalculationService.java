package com.company.application.attendance;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import org.springframework.stereotype.Service;

@Service
public class AttendanceCalculationService {

    public record CalculationResult(
            Instant scheduledStartAt,
            Instant scheduledEndAt,
            int breakMinutes,
            int workedMinutes,
            int lateMinutes,
            int earlyDepartureMinutes,
            int overtimeMinutes,
            AttendanceStatus status
    ) {
    }

    public CalculationResult calculate(
            WorkShift shift,
            LocalDate attendanceDate,
            Instant checkInAt,
            Instant checkOutAt
    ) {
        if (shift == null) {
            return calculateWithoutShift(checkInAt, checkOutAt);
        }

        Instant scheduledStart = toInstant(attendanceDate, shift.getStartTime());
        LocalDate endDate = shift.isCrossesMidnight() ? attendanceDate.plusDays(1) : attendanceDate;
        Instant scheduledEnd = toInstant(endDate, shift.getEndTime());

        int breakMinutes = Math.max(0, shift.getBreakMinutes());
        int lateMinutes = 0;
        int earlyDepartureMinutes = 0;
        int overtimeMinutes = 0;
        int workedMinutes = 0;

        if (checkInAt != null) {
            Instant graceStart = scheduledStart.plus(Duration.ofMinutes(Math.max(0, shift.getGraceLateMinutes())));
            if (checkInAt.isAfter(graceStart)) {
                lateMinutes = (int) Duration.between(scheduledStart, checkInAt).toMinutes();
                if (lateMinutes < 0) {
                    lateMinutes = 0;
                }
            }
        }

        if (checkOutAt != null) {
            Instant graceEnd = scheduledEnd.minus(Duration.ofMinutes(Math.max(0, shift.getGraceEarlyMinutes())));
            if (checkOutAt.isBefore(graceEnd)) {
                earlyDepartureMinutes = (int) Duration.between(checkOutAt, scheduledEnd).toMinutes();
                if (earlyDepartureMinutes < 0) {
                    earlyDepartureMinutes = 0;
                }
            }
            if (checkOutAt.isAfter(scheduledEnd)) {
                overtimeMinutes = (int) Duration.between(scheduledEnd, checkOutAt).toMinutes();
                if (overtimeMinutes < 0) {
                    overtimeMinutes = 0;
                }
            }
        }

        if (checkInAt != null && checkOutAt != null && !checkOutAt.isBefore(checkInAt)) {
            long raw = Duration.between(checkInAt, checkOutAt).toMinutes();
            workedMinutes = (int) Math.max(0, raw - breakMinutes);
        }

        AttendanceStatus status = resolveStatus(checkInAt, checkOutAt, lateMinutes, earlyDepartureMinutes, overtimeMinutes);
        return new CalculationResult(
                scheduledStart,
                scheduledEnd,
                breakMinutes,
                workedMinutes,
                lateMinutes,
                earlyDepartureMinutes,
                overtimeMinutes,
                status
        );
    }

    public void apply(AttendanceRecord record, CalculationResult result) {
        record.setScheduledStartAt(result.scheduledStartAt());
        record.setScheduledEndAt(result.scheduledEndAt());
        record.setBreakMinutes(result.breakMinutes());
        record.setWorkedMinutes(result.workedMinutes());
        record.setLateMinutes(result.lateMinutes());
        record.setEarlyDepartureMinutes(result.earlyDepartureMinutes());
        record.setOvertimeMinutes(result.overtimeMinutes());
        record.setAttendanceStatus(result.status());
    }

    private CalculationResult calculateWithoutShift(Instant checkInAt, Instant checkOutAt) {
        int workedMinutes = 0;
        if (checkInAt != null && checkOutAt != null && !checkOutAt.isBefore(checkInAt)) {
            workedMinutes = (int) Duration.between(checkInAt, checkOutAt).toMinutes();
        }
        AttendanceStatus status = resolveStatus(checkInAt, checkOutAt, 0, 0, 0);
        return new CalculationResult(null, null, 0, workedMinutes, 0, 0, 0, status);
    }

    private static AttendanceStatus resolveStatus(
            Instant checkInAt,
            Instant checkOutAt,
            int lateMinutes,
            int earlyDepartureMinutes,
            int overtimeMinutes
    ) {
        if (checkInAt == null && checkOutAt == null) {
            return AttendanceStatus.ABSENT;
        }
        if (checkInAt == null || checkOutAt == null) {
            return AttendanceStatus.INCOMPLETE;
        }
        if (lateMinutes > 0) {
            return AttendanceStatus.LATE;
        }
        if (earlyDepartureMinutes > 0) {
            return AttendanceStatus.EARLY_DEPARTURE;
        }
        if (overtimeMinutes > 0) {
            return AttendanceStatus.OVERTIME;
        }
        return AttendanceStatus.PRESENT;
    }

    private static Instant toInstant(LocalDate date, java.time.LocalTime time) {
        return LocalDateTime.of(date, time).toInstant(ZoneOffset.UTC);
    }
}
