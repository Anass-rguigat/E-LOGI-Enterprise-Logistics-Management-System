package com.company.application.attendance;

import java.time.Instant;
import java.util.ArrayList;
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

@Service
public class AttendanceValidationService {

    private final AttendanceRecordRepository attendanceRecordRepository;
    private final AttendanceCorrectionRepository correctionRepository;
    private final AttendanceService attendanceService;
    private final AttendanceScopeService scopeService;
    private final AttendancePeriodService periodService;
    private final AuditService auditService;

    public AttendanceValidationService(
            AttendanceRecordRepository attendanceRecordRepository,
            AttendanceCorrectionRepository correctionRepository,
            AttendanceService attendanceService,
            AttendanceScopeService scopeService,
            AttendancePeriodService periodService,
            AuditService auditService
    ) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.correctionRepository = correctionRepository;
        this.attendanceService = attendanceService;
        this.scopeService = scopeService;
        this.periodService = periodService;
        this.auditService = auditService;
    }

    @Transactional
    public AttendanceRecord validate(UUID actorUserId, UUID id) {
        AttendanceRecord record = attendanceService.require(id);
        scopeService.requireAccess(actorUserId, record.getEmployeeId());
        periodService.assertPeriodOpen(record.getAttendanceDate());
        applyValidation(actorUserId, record);
        AttendanceRecord saved = attendanceRecordRepository.save(record);
        auditService.record(
                AuditEventTypes.ATTENDANCE_VALIDATE,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of("attendanceId", saved.getId().toString())
        );
        return saved;
    }

    @Transactional
    public List<AttendanceRecord> validateBulk(UUID actorUserId, List<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "ids are required");
        }
        List<AttendanceRecord> saved = new ArrayList<>();
        for (UUID id : ids) {
            AttendanceRecord record = attendanceService.require(id);
            scopeService.requireAccess(actorUserId, record.getEmployeeId());
            periodService.assertPeriodOpen(record.getAttendanceDate());
            applyValidation(actorUserId, record);
            saved.add(attendanceRecordRepository.save(record));
            auditService.record(
                    AuditEventTypes.ATTENDANCE_VALIDATE,
                    AuditModules.ATTENDANCE,
                    AuditOutcome.SUCCESS,
                    actorUserId,
                    null,
                    Map.of("attendanceId", id.toString(), "bulk", true)
            );
        }
        return saved;
    }

    private void applyValidation(UUID actorUserId, AttendanceRecord record) {
        if (record.getValidationStatus() == ValidationStatus.CLOSED) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Cannot validate a closed attendance record");
        }
        if (record.getValidationStatus() == ValidationStatus.VALIDATED) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Attendance record is already validated");
        }
        if (correctionRepository.existsByAttendanceIdAndStatus(record.getId(), CorrectionStatus.PENDING)) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "Cannot validate while a correction request is pending"
            );
        }
        record.setValidationStatus(ValidationStatus.VALIDATED);
        record.setValidatedByUserId(actorUserId);
        record.setValidatedAt(Instant.now());
        record.setUpdatedByUserId(actorUserId);
    }
}
