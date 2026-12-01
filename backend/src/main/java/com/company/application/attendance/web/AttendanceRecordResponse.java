package com.company.application.attendance.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.attendance.AttendanceRecord;
import com.company.application.attendance.AttendanceSource;
import com.company.application.attendance.AttendanceStatus;
import com.company.application.attendance.ValidationStatus;
import com.company.application.attendance.WorkShift;
import com.company.application.hr.Employee;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.Warehouse;

public record AttendanceRecordResponse(
        UUID id,
        UUID employeeId,
        String employeeNumber,
        String employeeName,
        UUID warehouseId,
        String warehouseCode,
        UUID departmentId,
        String departmentCode,
        UUID shiftId,
        String shiftCode,
        String shiftName,
        LocalDate attendanceDate,
        Instant scheduledStartAt,
        Instant scheduledEndAt,
        Instant checkInAt,
        Instant checkOutAt,
        int breakMinutes,
        int workedMinutes,
        int lateMinutes,
        int earlyDepartureMinutes,
        int overtimeMinutes,
        AttendanceStatus attendanceStatus,
        ValidationStatus validationStatus,
        AttendanceSource source,
        String notes,
        String manualReason,
        UUID createdByUserId,
        UUID updatedByUserId,
        UUID validatedByUserId,
        Instant validatedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static AttendanceRecordResponse from(
            AttendanceRecord r,
            Employee employee,
            Warehouse warehouse,
            Department department,
            WorkShift shift
    ) {
        String employeeName = null;
        String employeeNumber = null;
        UUID warehouseId = null;
        String warehouseCode = null;
        UUID departmentId = null;
        String departmentCode = null;
        if (employee != null) {
            employeeNumber = employee.getEmployeeNumber();
            employeeName = employee.getFirstName() + " " + employee.getLastName();
            warehouseId = employee.getWarehouseId();
            departmentId = employee.getDepartmentId();
        }
        if (warehouse != null) {
            warehouseCode = warehouse.getCode();
        }
        if (department != null) {
            departmentCode = department.getCode();
        }
        return new AttendanceRecordResponse(
                r.getId(),
                r.getEmployeeId(),
                employeeNumber,
                employeeName,
                warehouseId,
                warehouseCode,
                departmentId,
                departmentCode,
                r.getShiftId(),
                shift == null ? null : shift.getCode(),
                shift == null ? null : shift.getName(),
                r.getAttendanceDate(),
                r.getScheduledStartAt(),
                r.getScheduledEndAt(),
                r.getCheckInAt(),
                r.getCheckOutAt(),
                r.getBreakMinutes(),
                r.getWorkedMinutes(),
                r.getLateMinutes(),
                r.getEarlyDepartureMinutes(),
                r.getOvertimeMinutes(),
                r.getAttendanceStatus(),
                r.getValidationStatus(),
                r.getSource(),
                r.getNotes(),
                r.getManualReason(),
                r.getCreatedByUserId(),
                r.getUpdatedByUserId(),
                r.getValidatedByUserId(),
                r.getValidatedAt(),
                r.getCreatedAt(),
                r.getUpdatedAt()
        );
    }
}
