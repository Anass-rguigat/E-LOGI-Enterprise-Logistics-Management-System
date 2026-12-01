package com.company.application.attendance;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.audit.AuditEventTypes;
import com.company.application.audit.AuditModules;
import com.company.application.audit.AuditOutcome;
import com.company.application.audit.AuditService;
import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;

@Service
public class AttendancePeriodService {

    private final AttendancePeriodRepository periodRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceCorrectionRepository correctionRepository;
    private final AuditService auditService;

    public AttendancePeriodService(
            AttendancePeriodRepository periodRepository,
            AttendanceRecordRepository recordRepository,
            AttendanceCorrectionRepository correctionRepository,
            AuditService auditService
    ) {
        this.periodRepository = periodRepository;
        this.recordRepository = recordRepository;
        this.correctionRepository = correctionRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<AttendancePeriod> list() {
        return periodRepository.findAllByOrderByYearDescMonthDesc();
    }

    @Transactional(readOnly = true)
    public AttendancePeriod get(UUID id) {
        return periodRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance period not found"));
    }

    @Transactional
    public AttendancePeriod getOrCreate(int year, int month) {
        validateYearMonth(year, month);
        return periodRepository.findByYearAndMonth(year, month).orElseGet(() -> {
            AttendancePeriod period = new AttendancePeriod();
            period.setYear(year);
            period.setMonth(month);
            period.setStatus(PeriodStatus.OPEN);
            return periodRepository.save(period);
        });
    }

    @Transactional
    public AttendancePeriod close(UUID actorUserId, int year, int month) {
        AttendancePeriod period = getOrCreate(year, month);
        if (period.getStatus() == PeriodStatus.CLOSED) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Attendance period is already closed");
        }

        YearMonth ym = YearMonth.of(year, month);
        LocalDate from = ym.atDay(1);
        LocalDate to = ym.atEndOfMonth();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("incomplete", recordRepository.countByMonthAndStatus(from, to, AttendanceStatus.INCOMPLETE));
        summary.put("absent", recordRepository.countByMonthAndStatus(from, to, AttendanceStatus.ABSENT));
        summary.put("pendingValidation", recordRepository.countByMonthAndValidation(
                from, to, ValidationStatus.PENDING_VALIDATION));
        summary.put("pendingCorrections", correctionRepository.countByStatusInMonth(
                CorrectionStatus.PENDING, from, to));
        period.setSummaryJson(toSummaryJson(summary));
        period.setStatus(PeriodStatus.CLOSED);
        period.setClosedAt(Instant.now());
        period.setClosedByUserId(actorUserId);

        List<AttendanceRecord> validated = recordRepository.findByMonthAndValidation(
                from, to, ValidationStatus.VALIDATED);
        for (AttendanceRecord record : validated) {
            record.setValidationStatus(ValidationStatus.CLOSED);
            recordRepository.save(record);
        }

        AttendancePeriod saved = periodRepository.save(period);
        auditService.record(
                AuditEventTypes.ATTENDANCE_PERIOD_CLOSE,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of("year", year, "month", month, "periodId", saved.getId().toString())
        );
        return saved;
    }

    @Transactional
    public AttendancePeriod reopen(UUID actorUserId, int year, int month, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reopen reason is required");
        }
        AttendancePeriod period = getOrCreate(year, month);
        if (period.getStatus() != PeriodStatus.CLOSED) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Attendance period is not closed");
        }
        period.setStatus(PeriodStatus.OPEN);
        period.setReopenReason(reason.trim());
        period.setReopenedAt(Instant.now());
        period.setReopenedByUserId(actorUserId);

        YearMonth ym = YearMonth.of(year, month);
        List<AttendanceRecord> closed = recordRepository.findByMonthAndValidation(
                ym.atDay(1), ym.atEndOfMonth(), ValidationStatus.CLOSED);
        for (AttendanceRecord record : closed) {
            record.setValidationStatus(ValidationStatus.VALIDATED);
            recordRepository.save(record);
        }

        AttendancePeriod saved = periodRepository.save(period);
        auditService.record(
                AuditEventTypes.ATTENDANCE_PERIOD_REOPEN,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "year", year,
                        "month", month,
                        "periodId", saved.getId().toString(),
                        "reason", reason.trim()
                )
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public void assertPeriodOpen(LocalDate date) {
        if (date == null) {
            return;
        }
        periodRepository.findByYearAndMonth(date.getYear(), date.getMonthValue()).ifPresent(period -> {
            if (period.getStatus() == PeriodStatus.CLOSED) {
                throw new ApplicationException(
                        ErrorCode.CONFLICT,
                        "Attendance period is closed for " + date.getYear() + "-" + date.getMonthValue()
                );
            }
        });
    }

    private static void validateYearMonth(int year, int month) {
        if (year < 2000 || year > 2100) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Year must be between 2000 and 2100");
        }
        if (month < 1 || month > 12) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Month must be between 1 and 12");
        }
    }

    private static String toSummaryJson(Map<String, Object> summary) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Object> entry : summary.entrySet()) {
            if (!first) {
                sb.append(',');
            }
            first = false;
            sb.append('"').append(entry.getKey()).append("\":").append(entry.getValue());
        }
        sb.append('}');
        return sb.toString();
    }
}
