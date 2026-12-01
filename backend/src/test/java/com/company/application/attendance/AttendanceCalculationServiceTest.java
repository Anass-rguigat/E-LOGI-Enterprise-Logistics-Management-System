package com.company.application.attendance;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AttendanceCalculationServiceTest {

    private AttendanceCalculationService service;
    private WorkShift dayShift;
    private WorkShift nightShift;

    @BeforeEach
    void setUp() {
        service = new AttendanceCalculationService();

        dayShift = new WorkShift();
        dayShift.setCode("DAY");
        dayShift.setName("Day");
        dayShift.setStartTime(LocalTime.of(8, 0));
        dayShift.setEndTime(LocalTime.of(17, 0));
        dayShift.setBreakMinutes(60);
        dayShift.setGraceLateMinutes(10);
        dayShift.setGraceEarlyMinutes(10);
        dayShift.setCrossesMidnight(false);

        nightShift = new WorkShift();
        nightShift.setCode("NIGHT");
        nightShift.setName("Night");
        nightShift.setStartTime(LocalTime.of(22, 0));
        nightShift.setEndTime(LocalTime.of(6, 0));
        nightShift.setBreakMinutes(30);
        nightShift.setGraceLateMinutes(5);
        nightShift.setGraceEarlyMinutes(5);
        nightShift.setCrossesMidnight(true);
    }

    @Test
    void presentWithinGraceIsNotLate() {
        LocalDate date = LocalDate.of(2026, 3, 10);
        var result = service.calculate(
                dayShift,
                date,
                Instant.parse("2026-03-10T08:09:00Z"),
                Instant.parse("2026-03-10T17:00:00Z")
        );
        assertThat(result.lateMinutes()).isZero();
        // 08:09 → 17:00 = 531 raw minutes − 60 break
        assertThat(result.workedMinutes()).isEqualTo(471);
        assertThat(result.status()).isEqualTo(AttendanceStatus.PRESENT);
    }

    @Test
    void latenessUsesScheduledStartAfterGrace() {
        LocalDate date = LocalDate.of(2026, 3, 10);
        var result = service.calculate(
                dayShift,
                date,
                Instant.parse("2026-03-10T08:20:00Z"),
                Instant.parse("2026-03-10T17:00:00Z")
        );
        assertThat(result.lateMinutes()).isEqualTo(20);
        assertThat(result.status()).isEqualTo(AttendanceStatus.LATE);
    }

    @Test
    void earlyDepartureAndOvertimeAreCalculated() {
        LocalDate date = LocalDate.of(2026, 3, 10);
        var early = service.calculate(
                dayShift,
                date,
                Instant.parse("2026-03-10T08:00:00Z"),
                Instant.parse("2026-03-10T16:30:00Z")
        );
        assertThat(early.earlyDepartureMinutes()).isEqualTo(30);
        assertThat(early.status()).isEqualTo(AttendanceStatus.EARLY_DEPARTURE);

        var overtime = service.calculate(
                dayShift,
                date,
                Instant.parse("2026-03-10T08:00:00Z"),
                Instant.parse("2026-03-10T18:15:00Z")
        );
        assertThat(overtime.overtimeMinutes()).isEqualTo(75);
        assertThat(overtime.status()).isEqualTo(AttendanceStatus.OVERTIME);
    }

    @Test
    void nightShiftCrossingMidnightSchedulesNextDayEnd() {
        LocalDate date = LocalDate.of(2026, 3, 10);
        var result = service.calculate(
                nightShift,
                date,
                Instant.parse("2026-03-10T22:00:00Z"),
                Instant.parse("2026-03-11T06:00:00Z")
        );
        assertThat(result.scheduledStartAt()).isEqualTo(Instant.parse("2026-03-10T22:00:00Z"));
        assertThat(result.scheduledEndAt()).isEqualTo(Instant.parse("2026-03-11T06:00:00Z"));
        assertThat(result.workedMinutes()).isEqualTo(450);
        assertThat(result.status()).isEqualTo(AttendanceStatus.PRESENT);
    }

    @Test
    void nightShiftLateAndIncompleteAreDetected() {
        LocalDate date = LocalDate.of(2026, 3, 10);
        var late = service.calculate(
                nightShift,
                date,
                Instant.parse("2026-03-10T22:30:00Z"),
                Instant.parse("2026-03-11T06:00:00Z")
        );
        assertThat(late.lateMinutes()).isEqualTo(30);
        assertThat(late.status()).isEqualTo(AttendanceStatus.LATE);

        var incomplete = service.calculate(
                nightShift,
                date,
                Instant.parse("2026-03-10T22:00:00Z"),
                null
        );
        assertThat(incomplete.status()).isEqualTo(AttendanceStatus.INCOMPLETE);
        assertThat(incomplete.workedMinutes()).isZero();
    }

    @Test
    void missingBothEventsIsAbsent() {
        var result = service.calculate(dayShift, LocalDate.of(2026, 3, 10), null, null);
        assertThat(result.status()).isEqualTo(AttendanceStatus.ABSENT);
    }
}
