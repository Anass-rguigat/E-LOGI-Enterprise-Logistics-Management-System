package com.company.application.attendance;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.attendance.web.AttendanceDashboardResponse;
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
public class AttendanceService {

    private final AttendanceRecordRepository attendanceRecordRepository;
    private final WorkShiftRepository workShiftRepository;
    private final WorkShiftService workShiftService;
    private final AttendanceCalculationService calculationService;
    private final AttendanceScopeService scopeService;
    private final EmployeeService employeeService;
    private final AuditService auditService;

    public AttendanceService(
            AttendanceRecordRepository attendanceRecordRepository,
            WorkShiftRepository workShiftRepository,
            WorkShiftService workShiftService,
            AttendanceCalculationService calculationService,
            AttendanceScopeService scopeService,
            EmployeeService employeeService,
            AuditService auditService
    ) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.workShiftRepository = workShiftRepository;
        this.workShiftService = workShiftService;
        this.calculationService = calculationService;
        this.scopeService = scopeService;
        this.employeeService = employeeService;
        this.auditService = auditService;
    }

    @Transactional
    public AttendanceRecord checkIn(UUID actorUserId) {
        Employee employee = scopeService.resolveOwnEmployee(actorUserId);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        List<AttendanceRecord> open = attendanceRecordRepository.findOpenSessions(employee.getId());
        if (!open.isEmpty()) {
            throw new ApplicationException(ErrorCode.CONFLICT, "An open check-in session already exists");
        }

        AttendanceRecord existing = attendanceRecordRepository
                .findByEmployeeIdAndAttendanceDateAndDeletedAtIsNull(employee.getId(), today)
                .orElse(null);
        if (existing != null && existing.getCheckInAt() != null) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Already checked in for today");
        }

        WorkShift shift = resolveShift(employee);
        Instant now = Instant.now();

        AttendanceRecord record = existing != null ? existing : new AttendanceRecord();
        record.setEmployeeId(employee.getId());
        record.setAttendanceDate(today);
        if (shift != null) {
            record.setShiftId(shift.getId());
        }
        record.setCheckInAt(now);
        record.setSource(AttendanceSource.SELF_SERVICE);
        record.setCreatedByUserId(actorUserId);
        record.setUpdatedByUserId(actorUserId);
        record.setValidationStatus(ValidationStatus.DRAFT);

        if (employee.getEmploymentStatus() == EmploymentStatus.ON_LEAVE) {
            record.setAttendanceStatus(AttendanceStatus.ON_LEAVE);
            record.setBreakMinutes(shift == null ? 0 : shift.getBreakMinutes());
            if (shift != null) {
                var calc = calculationService.calculate(shift, today, now, null);
                record.setScheduledStartAt(calc.scheduledStartAt());
                record.setScheduledEndAt(calc.scheduledEndAt());
            }
        } else {
            recalculate(record, shift);
        }

        AttendanceRecord saved = attendanceRecordRepository.save(record);
        auditService.record(
                AuditEventTypes.ATTENDANCE_CHECK_IN,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "attendanceId", saved.getId().toString(),
                        "employeeId", employee.getId().toString()
                )
        );
        return saved;
    }

    @Transactional
    public AttendanceRecord checkOut(UUID actorUserId) {
        Employee employee = scopeService.resolveOwnEmployee(actorUserId);
        List<AttendanceRecord> open = attendanceRecordRepository.findOpenSessions(employee.getId());
        if (open.isEmpty()) {
            throw new ApplicationException(ErrorCode.CONFLICT, "No open check-in session found");
        }
        AttendanceRecord record = open.getFirst();

        Instant now = Instant.now();
        if (record.getCheckInAt() != null && now.isBefore(record.getCheckInAt())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Check-out cannot be before check-in");
        }
        record.setCheckOutAt(now);
        record.setUpdatedByUserId(actorUserId);

        WorkShift shift = record.getShiftId() == null ? null : workShiftService.get(record.getShiftId());
        if (employee.getEmploymentStatus() == EmploymentStatus.ON_LEAVE) {
            record.setAttendanceStatus(AttendanceStatus.ON_LEAVE);
            if (shift != null) {
                var calc = calculationService.calculate(shift, record.getAttendanceDate(),
                        record.getCheckInAt(), now);
                record.setScheduledStartAt(calc.scheduledStartAt());
                record.setScheduledEndAt(calc.scheduledEndAt());
                record.setBreakMinutes(calc.breakMinutes());
                record.setWorkedMinutes(calc.workedMinutes());
            }
        } else {
            recalculate(record, shift);
        }

        AttendanceRecord saved = attendanceRecordRepository.save(record);
        auditService.record(
                AuditEventTypes.ATTENDANCE_CHECK_OUT,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "attendanceId", saved.getId().toString(),
                        "employeeId", employee.getId().toString()
                )
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public AttendanceRecord getToday(UUID actorUserId) {
        Employee employee = scopeService.resolveOwnEmployee(actorUserId);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        return attendanceRecordRepository
                .findByEmployeeIdAndAttendanceDateAndDeletedAtIsNull(employee.getId(), today)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public Page<AttendanceRecord> history(
            UUID actorUserId,
            LocalDate dateFrom,
            LocalDate dateTo,
            Pageable pageable
    ) {
        Employee employee = scopeService.resolveOwnEmployee(actorUserId);
        return attendanceRecordRepository.findHistory(employee.getId(), dateFrom, dateTo, pageable);
    }

    @Transactional(readOnly = true)
    public AttendanceRecord get(UUID actorUserId, UUID id) {
        AttendanceRecord record = require(id);
        // READ_OWN / check-in users may only load their own record; managers use ATTENDANCE_READ scope.
        scopeService.requireAccess(actorUserId, record.getEmployeeId());
        return record;
    }

    @Transactional(readOnly = true)
    public Page<AttendanceRecord> search(
            UUID actorUserId,
            LocalDate dateFrom,
            LocalDate dateTo,
            UUID employeeId,
            UUID warehouseId,
            UUID departmentId,
            UUID shiftId,
            AttendanceStatus attendanceStatus,
            ValidationStatus validationStatus,
            String q,
            Pageable pageable
    ) {
        if (employeeId != null) {
            scopeService.requireAccess(actorUserId, employeeId);
        }
        UUID scopeWarehouseId = scopeService.scopeWarehouseId(actorUserId);
        return attendanceRecordRepository.search(
                dateFrom,
                dateTo,
                employeeId,
                warehouseId,
                departmentId,
                shiftId,
                attendanceStatus,
                validationStatus,
                normalizeQ(q),
                scopeWarehouseId,
                pageable
        );
    }

    @Transactional
    public AttendanceRecord create(UUID actorUserId, CreateAttendanceCommand command) {
        if (command.employeeId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "employeeId is required");
        }
        if (command.attendanceDate() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "attendanceDate is required");
        }
        if (command.reason() == null || command.reason().isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reason is required for manual create");
        }
        scopeService.requireAccess(actorUserId, command.employeeId());
        if (attendanceRecordRepository.existsByEmployeeIdAndAttendanceDateAndDeletedAtIsNull(
                command.employeeId(), command.attendanceDate())) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Attendance record already exists for this date");
        }

        Employee employee = employeeService.get(command.employeeId());
        WorkShift shift = resolveShiftForCommand(command.shiftId(), employee);

        AttendanceRecord record = new AttendanceRecord();
        record.setEmployeeId(employee.getId());
        record.setAttendanceDate(command.attendanceDate());
        if (shift != null) {
            record.setShiftId(shift.getId());
        }
        record.setCheckInAt(command.checkInAt());
        record.setCheckOutAt(command.checkOutAt());
        record.setNotes(command.notes() == null ? "" : command.notes().trim());
        record.setManualReason(command.reason().trim());
        record.setSource(AttendanceSource.MANUAL);
        record.setCreatedByUserId(actorUserId);
        record.setUpdatedByUserId(actorUserId);
        record.setValidationStatus(ValidationStatus.DRAFT);

        applyEmploymentOrRecalc(record, employee, shift);

        AttendanceRecord saved = attendanceRecordRepository.save(record);
        auditService.record(
                AuditEventTypes.ATTENDANCE_CREATE,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "attendanceId", saved.getId().toString(),
                        "employeeId", employee.getId().toString(),
                        "reason", command.reason().trim()
                )
        );
        return saved;
    }

    @Transactional
    public AttendanceRecord update(UUID actorUserId, UUID id, UpdateAttendanceCommand command) {
        AttendanceRecord record = require(id);
        scopeService.requireAccess(actorUserId, record.getEmployeeId());

        if (command.reason() == null || command.reason().isBlank()) {
            boolean timeChange = command.checkInAt() != null || command.checkOutAt() != null;
            if (timeChange) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reason is required for time changes");
            }
        }

        Employee employee = employeeService.get(record.getEmployeeId());
        if (command.shiftId() != null) {
            WorkShift shift = workShiftService.get(command.shiftId());
            workShiftService.assertApplicableToEmployee(shift, employee);
            record.setShiftId(shift.getId());
        }
        if (command.checkInAt() != null) {
            record.setCheckInAt(command.checkInAt());
        }
        if (command.checkOutAt() != null) {
            record.setCheckOutAt(command.checkOutAt());
        }
        if (record.getCheckInAt() != null && record.getCheckOutAt() != null
                && record.getCheckOutAt().isBefore(record.getCheckInAt())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Check-out cannot be before check-in");
        }
        if (command.notes() != null) {
            record.setNotes(command.notes().trim());
        }
        if (command.reason() != null && !command.reason().isBlank()) {
            record.setManualReason(command.reason().trim());
        }
        record.setUpdatedByUserId(actorUserId);

        WorkShift shift = record.getShiftId() == null ? null : workShiftService.get(record.getShiftId());
        applyEmploymentOrRecalc(record, employee, shift);

        AttendanceRecord saved = attendanceRecordRepository.save(record);
        auditService.record(
                AuditEventTypes.ATTENDANCE_UPDATE,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "attendanceId", saved.getId().toString(),
                        "reason", command.reason() == null ? "" : command.reason().trim()
                )
        );
        return saved;
    }

    @Transactional
    public void softDelete(UUID actorUserId, UUID id) {
        AttendanceRecord record = require(id);
        scopeService.requireAccess(actorUserId, record.getEmployeeId());
        record.setDeletedAt(Instant.now());
        record.setUpdatedByUserId(actorUserId);
        attendanceRecordRepository.save(record);
        auditService.record(
                AuditEventTypes.ATTENDANCE_DELETE,
                AuditModules.ATTENDANCE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of("attendanceId", id.toString())
        );
    }

    @Transactional(readOnly = true)
    public AttendanceDashboardResponse dashboard(UUID actorUserId, LocalDate date) {
        LocalDate target = date == null ? LocalDate.now(ZoneOffset.UTC) : date;
        UUID scopeWarehouseId = scopeService.scopeWarehouseId(actorUserId);
        return new AttendanceDashboardResponse(
                target,
                attendanceRecordRepository.countByDate(target, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(target, AttendanceStatus.PRESENT, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(target, AttendanceStatus.LATE, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(target, AttendanceStatus.ABSENT, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(target, AttendanceStatus.INCOMPLETE, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(
                        target, AttendanceStatus.EARLY_DEPARTURE, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(target, AttendanceStatus.OVERTIME, scopeWarehouseId),
                attendanceRecordRepository.countByDateAndStatus(target, AttendanceStatus.ON_LEAVE, scopeWarehouseId),
                0L
        );
    }

    @Transactional(readOnly = true)
    public List<AttendanceRecord> listForExport(
            UUID actorUserId,
            LocalDate dateFrom,
            LocalDate dateTo,
            UUID employeeId,
            UUID warehouseId,
            UUID departmentId,
            UUID shiftId,
            AttendanceStatus attendanceStatus,
            ValidationStatus validationStatus,
            String q
    ) {
        return search(
                actorUserId,
                dateFrom,
                dateTo,
                employeeId,
                warehouseId,
                departmentId,
                shiftId,
                attendanceStatus,
                validationStatus,
                q,
                Pageable.unpaged()
        ).getContent();
    }

    AttendanceRecord require(UUID id) {
        return attendanceRecordRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found"));
    }

    void recalculate(AttendanceRecord record, WorkShift shift) {
        var result = calculationService.calculate(
                shift,
                record.getAttendanceDate(),
                record.getCheckInAt(),
                record.getCheckOutAt()
        );
        calculationService.apply(record, result);
    }

    private void applyEmploymentOrRecalc(AttendanceRecord record, Employee employee, WorkShift shift) {
        if (employee.getEmploymentStatus() == EmploymentStatus.ON_LEAVE) {
            record.setAttendanceStatus(AttendanceStatus.ON_LEAVE);
            if (shift != null) {
                var calc = calculationService.calculate(
                        shift, record.getAttendanceDate(), record.getCheckInAt(), record.getCheckOutAt());
                record.setScheduledStartAt(calc.scheduledStartAt());
                record.setScheduledEndAt(calc.scheduledEndAt());
                record.setBreakMinutes(calc.breakMinutes());
                record.setWorkedMinutes(calc.workedMinutes());
                record.setLateMinutes(0);
                record.setEarlyDepartureMinutes(0);
                record.setOvertimeMinutes(0);
            }
        } else {
            recalculate(record, shift);
        }
    }

    private WorkShift resolveShift(Employee employee) {
        if (employee.getDefaultShiftId() != null) {
            WorkShift preferred = workShiftRepository.findByIdAndDeletedAtIsNull(employee.getDefaultShiftId())
                    .orElse(null);
            if (preferred != null) {
                try {
                    workShiftService.assertApplicableToEmployee(preferred, employee);
                    return preferred;
                } catch (ApplicationException ignored) {
                    // fall through to placement-based resolution
                }
            }
        }
        List<WorkShift> applicable = workShiftService.listApplicableForEmployee(employee);
        if (applicable.isEmpty()) {
            return null;
        }
        if (employee.getShiftPattern() != null) {
            String pattern = employee.getShiftPattern().name();
            for (WorkShift shift : applicable) {
                if (shift.getCode().equalsIgnoreCase(pattern)) {
                    return shift;
                }
            }
        }
        return applicable.getFirst();
    }

    private WorkShift resolveShiftForCommand(UUID shiftId, Employee employee) {
        if (shiftId != null) {
            WorkShift shift = workShiftService.get(shiftId);
            workShiftService.assertApplicableToEmployee(shift, employee);
            return shift;
        }
        return resolveShift(employee);
    }

    private static String normalizeQ(String q) {
        if (q == null) {
            return null;
        }
        String trimmed = q.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
