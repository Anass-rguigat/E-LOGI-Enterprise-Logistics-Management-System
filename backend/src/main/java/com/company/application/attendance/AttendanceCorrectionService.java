package com.company.application.attendance;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.audit.AuditEventTypes;
import com.company.application.audit.AuditModules;
import com.company.application.audit.AuditOutcome;
import com.company.application.audit.AuditService;
import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeService;
import com.company.application.hr.EmploymentStatus;

@Service
public class AttendanceCorrectionService {

    private final AttendanceCorrectionRepository correctionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final AttendanceService attendanceService;
    private final AttendanceScopeService scopeService;
    private final AttendancePeriodService periodService;
    private final WorkShiftService workShiftService;
    private final EmployeeService employeeService;
    private final AuditService auditService;

    public AttendanceCorrectionService(
            AttendanceCorrectionRepository correctionRepository,
            AttendanceRecordRepository attendanceRecordRepository,
            AttendanceService attendanceService,
            AttendanceScopeService scopeService,
            AttendancePeriodService periodService,
            WorkShiftService workShiftService,
            EmployeeService employeeService,
            AuditService auditService
    ) {
        this.correctionRepository = correctionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.attendanceService = attendanceService;
        this.scopeService = scopeService;
        this.periodService = periodService;
        this.workShiftService = workShiftService;
        this.employeeService = employeeService;
        this.auditService = auditService;
    }

    @Transactional
    public AttendanceCorrection requestCorrection(
            UUID actorUserId,
            UUID attendanceId,
            Instant requestedCheckInAt,
            Instant requestedCheckOutAt,
            String reason
    ) {
        Employee own = scopeService.resolveOwnEmployee(actorUserId);
        AttendanceRecord record = attendanceService.require(attendanceId);
        if (!record.getEmployeeId().equals(own.getId())) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Can only request corrections for own attendance");
        }
        periodService.assertPeriodOpen(record.getAttendanceDate());
        if (record.getValidationStatus() == ValidationStatus.CLOSED) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Cannot correct a closed attendance record");
        }
        if (reason == null || reason.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reason is required");
        }
        if (requestedCheckInAt == null && requestedCheckOutAt == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Requested check-in or check-out is required");
        }
        if (correctionRepository.existsByAttendanceIdAndStatus(attendanceId, CorrectionStatus.PENDING)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "A pending correction already exists");
        }

        AttendanceCorrection correction = new AttendanceCorrection();
        correction.setAttendanceId(attendanceId);
        correction.setRequestedCheckInAt(requestedCheckInAt);
        correction.setRequestedCheckOutAt(requestedCheckOutAt);
        correction.setReason(reason.trim());
        correction.setStatus(CorrectionStatus.PENDING);
        correction.setRequestedByUserId(actorUserId);
        correction.setOriginalCheckInAt(record.getCheckInAt());
        correction.setOriginalCheckOutAt(record.getCheckOutAt());

        AttendanceCorrection saved = correctionRepository.save(correction);
        auditService.record(
                AuditEventTypes.ATTENDANCE_CORRECTION_REQUEST,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "correctionId", saved.getId().toString(),
                        "attendanceId", attendanceId.toString()
                )
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public Page<AttendanceCorrection> search(
            UUID actorUserId,
            CorrectionStatus status,
            UUID employeeId,
            Pageable pageable
    ) {
        if (employeeId != null) {
            scopeService.requireAccess(actorUserId, employeeId);
        }
        UUID scopeWarehouseId = scopeService.scopeWarehouseId(actorUserId);
        return correctionRepository.search(status, employeeId, scopeWarehouseId, pageable);
    }

    @Transactional(readOnly = true)
    public AttendanceCorrection get(UUID actorUserId, UUID id) {
        AttendanceCorrection correction = require(id);
        AttendanceRecord record = attendanceService.require(correction.getAttendanceId());
        scopeService.requireAccess(actorUserId, record.getEmployeeId());
        return correction;
    }

    @Transactional
    public AttendanceCorrection approve(UUID actorUserId, UUID id, String reviewerComment) {
        AttendanceCorrection correction = require(id);
        if (correction.getStatus() != CorrectionStatus.PENDING) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Correction is not pending");
        }
        AttendanceRecord record = attendanceService.require(correction.getAttendanceId());
        scopeService.requireAccess(actorUserId, record.getEmployeeId());
        periodService.assertPeriodOpen(record.getAttendanceDate());

        correction.setOriginalCheckInAt(record.getCheckInAt());
        correction.setOriginalCheckOutAt(record.getCheckOutAt());

        if (correction.getRequestedCheckInAt() != null) {
            record.setCheckInAt(correction.getRequestedCheckInAt());
        }
        if (correction.getRequestedCheckOutAt() != null) {
            record.setCheckOutAt(correction.getRequestedCheckOutAt());
        }
        if (record.getCheckInAt() != null && record.getCheckOutAt() != null
                && record.getCheckOutAt().isBefore(record.getCheckInAt())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Check-out cannot be before check-in");
        }

        Employee employee = employeeService.get(record.getEmployeeId());
        WorkShift shift = record.getShiftId() == null ? null : workShiftService.get(record.getShiftId());
        if (employee.getEmploymentStatus() == EmploymentStatus.ON_LEAVE) {
            record.setAttendanceStatus(AttendanceStatus.ON_LEAVE);
        } else {
            attendanceService.recalculate(record, shift);
        }
        record.setSource(AttendanceSource.CORRECTION);
        record.setUpdatedByUserId(actorUserId);
        if (record.getCheckInAt() != null && record.getCheckOutAt() != null
                && record.getAttendanceStatus() != AttendanceStatus.ON_LEAVE) {
            record.setValidationStatus(ValidationStatus.PENDING_VALIDATION);
        }
        attendanceRecordRepository.save(record);

        correction.setStatus(CorrectionStatus.APPROVED);
        correction.setReviewedByUserId(actorUserId);
        correction.setReviewedAt(Instant.now());
        if (reviewerComment != null) {
            correction.setReviewerComment(reviewerComment.trim());
        }
        AttendanceCorrection saved = correctionRepository.save(correction);

        auditService.record(
                AuditEventTypes.ATTENDANCE_CORRECTION_APPROVE,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "correctionId", saved.getId().toString(),
                        "attendanceId", record.getId().toString()
                )
        );
        return saved;
    }

    @Transactional
    public AttendanceCorrection reject(UUID actorUserId, UUID id, String reviewerComment) {
        AttendanceCorrection correction = require(id);
        if (correction.getStatus() != CorrectionStatus.PENDING) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Correction is not pending");
        }
        AttendanceRecord record = attendanceService.require(correction.getAttendanceId());
        scopeService.requireAccess(actorUserId, record.getEmployeeId());
        if (reviewerComment == null || reviewerComment.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reviewer comment is required to reject");
        }

        correction.setStatus(CorrectionStatus.REJECTED);
        correction.setReviewerComment(reviewerComment.trim());
        correction.setReviewedByUserId(actorUserId);
        correction.setReviewedAt(Instant.now());
        AttendanceCorrection saved = correctionRepository.save(correction);

        auditService.record(
                AuditEventTypes.ATTENDANCE_CORRECTION_REJECT,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "correctionId", saved.getId().toString(),
                        "attendanceId", record.getId().toString()
                )
        );
        return saved;
    }

    private AttendanceCorrection require(UUID id) {
        return correctionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance correction not found"));
    }
}
