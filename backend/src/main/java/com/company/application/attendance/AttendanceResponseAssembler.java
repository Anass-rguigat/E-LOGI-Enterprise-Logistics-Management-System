package com.company.application.attendance;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.company.application.attendance.web.AttendanceCorrectionResponse;
import com.company.application.attendance.web.AttendanceRecordResponse;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentRepository;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;

@Component
public class AttendanceResponseAssembler {

    private final EmployeeRepository employeeRepository;
    private final WarehouseRepository warehouseRepository;
    private final DepartmentRepository departmentRepository;
    private final WorkShiftRepository workShiftRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;

    public AttendanceResponseAssembler(
            EmployeeRepository employeeRepository,
            WarehouseRepository warehouseRepository,
            DepartmentRepository departmentRepository,
            WorkShiftRepository workShiftRepository,
            AttendanceRecordRepository attendanceRecordRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.warehouseRepository = warehouseRepository;
        this.departmentRepository = departmentRepository;
        this.workShiftRepository = workShiftRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
    }

    public AttendanceRecordResponse toResponse(AttendanceRecord record) {
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(record.getEmployeeId()).orElse(null);
        WorkShift shift = record.getShiftId() == null
                ? null
                : workShiftRepository.findByIdAndDeletedAtIsNull(record.getShiftId()).orElse(null);
        Warehouse warehouse = null;
        Department department = null;
        if (employee != null) {
            warehouse = warehouseRepository.findByIdAndDeletedAtIsNull(employee.getWarehouseId()).orElse(null);
            department = departmentRepository.findByIdAndDeletedAtIsNull(employee.getDepartmentId()).orElse(null);
        }
        return AttendanceRecordResponse.from(record, employee, warehouse, department, shift);
    }

    public Map<UUID, AttendanceRecordResponse> toResponseMap(Collection<AttendanceRecord> records) {
        if (records.isEmpty()) {
            return Map.of();
        }
        Set<UUID> employeeIds = records.stream().map(AttendanceRecord::getEmployeeId).collect(Collectors.toSet());
        Set<UUID> shiftIds = records.stream()
                .map(AttendanceRecord::getShiftId)
                .filter(id -> id != null)
                .collect(Collectors.toSet());

        Map<UUID, Employee> employees = employeeRepository.findAllById(employeeIds).stream()
                .filter(e -> e.getDeletedAt() == null)
                .collect(Collectors.toMap(Employee::getId, Function.identity()));
        Set<UUID> warehouseIds = employees.values().stream().map(Employee::getWarehouseId).collect(Collectors.toSet());
        Set<UUID> departmentIds = employees.values().stream().map(Employee::getDepartmentId).collect(Collectors.toSet());

        Map<UUID, Warehouse> warehouses = warehouseRepository.findAllById(warehouseIds).stream()
                .filter(w -> w.getDeletedAt() == null)
                .collect(Collectors.toMap(Warehouse::getId, Function.identity()));
        Map<UUID, Department> departments = departmentRepository.findAllById(departmentIds).stream()
                .filter(d -> d.getDeletedAt() == null)
                .collect(Collectors.toMap(Department::getId, Function.identity()));
        Map<UUID, WorkShift> shifts = workShiftRepository.findAllById(shiftIds).stream()
                .filter(s -> s.getDeletedAt() == null)
                .collect(Collectors.toMap(WorkShift::getId, Function.identity()));

        Map<UUID, AttendanceRecordResponse> result = new HashMap<>();
        for (AttendanceRecord record : records) {
            Employee employee = employees.get(record.getEmployeeId());
            Warehouse warehouse = employee == null ? null : warehouses.get(employee.getWarehouseId());
            Department department = employee == null ? null : departments.get(employee.getDepartmentId());
            WorkShift shift = record.getShiftId() == null ? null : shifts.get(record.getShiftId());
            result.put(record.getId(), AttendanceRecordResponse.from(record, employee, warehouse, department, shift));
        }
        return result;
    }

    public AttendanceCorrectionResponse toCorrectionResponse(AttendanceCorrection correction) {
        AttendanceRecord record = attendanceRecordRepository.findByIdAndDeletedAtIsNull(correction.getAttendanceId())
                .orElse(null);
        Employee employee = null;
        if (record != null) {
            employee = employeeRepository.findByIdAndDeletedAtIsNull(record.getEmployeeId()).orElse(null);
        }
        return AttendanceCorrectionResponse.from(correction, record, employee);
    }
}
