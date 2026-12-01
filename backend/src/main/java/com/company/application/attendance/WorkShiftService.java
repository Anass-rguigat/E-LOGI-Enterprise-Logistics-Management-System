package com.company.application.attendance;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.Employee;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentRepository;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionRepository;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;

@Service
public class WorkShiftService {

    private final WorkShiftRepository workShiftRepository;
    private final WarehouseRepository warehouseRepository;
    private final DepartmentRepository departmentRepository;
    private final PositionRepository positionRepository;

    public WorkShiftService(
            WorkShiftRepository workShiftRepository,
            WarehouseRepository warehouseRepository,
            DepartmentRepository departmentRepository,
            PositionRepository positionRepository
    ) {
        this.workShiftRepository = workShiftRepository;
        this.warehouseRepository = warehouseRepository;
        this.departmentRepository = departmentRepository;
        this.positionRepository = positionRepository;
    }

    @Transactional(readOnly = true)
    public Page<WorkShift> search(
            String q,
            Boolean active,
            UUID warehouseId,
            UUID departmentId,
            UUID positionId,
            Pageable pageable
    ) {
        return workShiftRepository.search(
                normalizeQ(q), active, warehouseId, departmentId, positionId, pageable);
    }

    @Transactional(readOnly = true)
    public List<WorkShift> listActive(UUID warehouseId, UUID departmentId, UUID positionId) {
        if (warehouseId != null && (departmentId != null || positionId != null)) {
            // Placement-aware: warehouse-wide + matching dept/position scopes.
            return workShiftRepository.findApplicable(warehouseId, departmentId, positionId);
        }
        if (warehouseId != null || departmentId != null || positionId != null) {
            return workShiftRepository.search(
                    null, true, warehouseId, departmentId, positionId, Pageable.unpaged()
            ).getContent();
        }
        return workShiftRepository.findByActiveTrueAndDeletedAtIsNullOrderByNameAsc();
    }

    @Transactional(readOnly = true)
    public List<WorkShift> listApplicableForEmployee(Employee employee) {
        if (employee.getWarehouseId() == null) {
            return List.of();
        }
        return workShiftRepository.findApplicable(
                employee.getWarehouseId(),
                employee.getDepartmentId(),
                employee.getPositionId()
        );
    }

    @Transactional(readOnly = true)
    public WorkShift get(UUID id) {
        return workShiftRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Work shift not found"));
    }

    @Transactional(readOnly = true)
    public void assertApplicableToEmployee(WorkShift shift, Employee employee) {
        if (shift.getWarehouseId() == null
                || employee.getWarehouseId() == null
                || !shift.getWarehouseId().equals(employee.getWarehouseId())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Work shift does not belong to the employee's warehouse"
            );
        }
        if (shift.getDepartmentId() != null
                && (employee.getDepartmentId() == null
                || !shift.getDepartmentId().equals(employee.getDepartmentId()))) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Work shift does not apply to the employee's department"
            );
        }
        if (shift.getPositionId() != null
                && (employee.getPositionId() == null
                || !shift.getPositionId().equals(employee.getPositionId()))) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Work shift does not apply to the employee's position"
            );
        }
    }

    @Transactional
    public WorkShift create(CreateWorkShiftCommand command) {
        Placement placement = requirePlacement(
                command.warehouseId(), command.departmentId(), command.positionId());
        LocalTime startTime = requireTime(command.startTime(), "startTime");
        LocalTime endTime = requireTime(command.endTime(), "endTime");
        WorkShift shift = new WorkShift();
        shift.setWarehouseId(placement.warehouseId());
        shift.setDepartmentId(placement.departmentId());
        shift.setPositionId(placement.positionId());
        shift.setCode(nextShiftCode());
        shift.setName(requireName(command.name()));
        shift.setStartTime(startTime);
        shift.setEndTime(endTime);
        shift.setBreakMinutes(requireNonNegative(command.breakMinutes(), "breakMinutes"));
        shift.setGraceLateMinutes(requireNonNegative(
                command.graceLateMinutes() == null ? 10 : command.graceLateMinutes(), "graceLateMinutes"));
        shift.setGraceEarlyMinutes(requireNonNegative(
                command.graceEarlyMinutes() == null ? 10 : command.graceEarlyMinutes(), "graceEarlyMinutes"));
        shift.setCrossesMidnight(derivesCrossesMidnight(startTime, endTime));
        shift.setActive(true);
        shift.setNotes(command.notes() == null ? "" : command.notes().trim());
        return workShiftRepository.save(shift);
    }

    @Transactional
    public WorkShift update(UUID id, UpdateWorkShiftCommand command) {
        WorkShift shift = get(id);
        // Full-form updates send warehouseId; optional department/position may be cleared to null.
        if (command.warehouseId() != null) {
            Placement placement = requirePlacement(
                    command.warehouseId(), command.departmentId(), command.positionId());
            shift.setWarehouseId(placement.warehouseId());
            shift.setDepartmentId(placement.departmentId());
            shift.setPositionId(placement.positionId());
        }

        // Code is assigned automatically and stays immutable.
        if (command.name() != null && !command.name().isBlank()) {
            shift.setName(requireName(command.name()));
        }
        if (command.startTime() != null) {
            shift.setStartTime(command.startTime());
        }
        if (command.endTime() != null) {
            shift.setEndTime(command.endTime());
        }
        if (command.breakMinutes() != null) {
            shift.setBreakMinutes(requireNonNegative(command.breakMinutes(), "breakMinutes"));
        }
        if (command.graceLateMinutes() != null) {
            shift.setGraceLateMinutes(requireNonNegative(command.graceLateMinutes(), "graceLateMinutes"));
        }
        if (command.graceEarlyMinutes() != null) {
            shift.setGraceEarlyMinutes(requireNonNegative(command.graceEarlyMinutes(), "graceEarlyMinutes"));
        }
        shift.setCrossesMidnight(derivesCrossesMidnight(shift.getStartTime(), shift.getEndTime()));
        if (command.notes() != null) {
            shift.setNotes(command.notes().trim());
        }
        return workShiftRepository.save(shift);
    }

    private String nextShiftCode() {
        long next = workShiftRepository.findMaxShiftSequence() + 1;
        String candidate = String.format(Locale.ROOT, "WS-%05d", next);
        while (workShiftRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "WS-%05d", next);
        }
        return candidate;
    }

    private static boolean derivesCrossesMidnight(LocalTime startTime, LocalTime endTime) {
        if (startTime == null || endTime == null) {
            return false;
        }
        return !endTime.isAfter(startTime);
    }

    @Transactional
    public void softDelete(UUID id) {
        WorkShift shift = get(id);
        shift.setActive(false);
        shift.setDeletedAt(Instant.now());
        workShiftRepository.save(shift);
    }

    private Placement requirePlacement(UUID warehouseId, UUID departmentId, UUID positionId) {
        if (warehouseId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "warehouseId is required");
        }
        Warehouse warehouse = warehouseRepository.findByIdAndDeletedAtIsNull(warehouseId)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));

        UUID resolvedDepartmentId = null;
        if (departmentId != null) {
            Department department = departmentRepository.findByIdAndDeletedAtIsNull(departmentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
            if (!warehouse.getId().equals(department.getWarehouseId())) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Department does not belong to warehouse");
            }
            resolvedDepartmentId = department.getId();
        }

        UUID resolvedPositionId = null;
        if (positionId != null) {
            if (resolvedDepartmentId == null) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "departmentId is required when positionId is set");
            }
            Position position = positionRepository.findByIdAndDeletedAtIsNull(positionId)
                    .orElseThrow(() -> new ResourceNotFoundException("Position not found"));
            if (!resolvedDepartmentId.equals(position.getDepartmentId())) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Position does not belong to department");
            }
            resolvedPositionId = position.getId();
        }

        return new Placement(warehouse.getId(), resolvedDepartmentId, resolvedPositionId);
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Name is required");
        }
        return name.trim();
    }

    private static LocalTime requireTime(LocalTime time, String field) {
        if (time == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " is required");
        }
        return time;
    }

    private static int requireNonNegative(Integer value, String field) {
        if (value == null || value < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
        return value;
    }

    private static String normalizeQ(String q) {
        if (q == null) {
            return null;
        }
        String trimmed = q.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private record Placement(UUID warehouseId, UUID departmentId, UUID positionId) {
    }
}
