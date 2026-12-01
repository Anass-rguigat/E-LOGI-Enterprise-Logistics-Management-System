package com.company.application.warehouse;

import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;

@Service
public class DepartmentService {

    private final DepartmentRepository departmentRepository;
    private final PositionRepository positionRepository;
    private final WarehouseService warehouseService;
    private final WarehouseRepository warehouseRepository;

    public DepartmentService(
            DepartmentRepository departmentRepository,
            PositionRepository positionRepository,
            WarehouseService warehouseService,
            WarehouseRepository warehouseRepository
    ) {
        this.departmentRepository = departmentRepository;
        this.positionRepository = positionRepository;
        this.warehouseService = warehouseService;
        this.warehouseRepository = warehouseRepository;
    }

    @Transactional(readOnly = true)
    public Page<Department> search(UUID warehouseId, String q, DepartmentStatus status, Pageable pageable) {
        warehouseService.get(warehouseId);
        return departmentRepository.searchByWarehouse(warehouseId, normalizeQ(q), status, pageable);
    }

    @Transactional(readOnly = true)
    public Page<Department> searchAll(UUID warehouseId, String q, DepartmentStatus status, Pageable pageable) {
        if (warehouseId != null) {
            warehouseService.get(warehouseId);
        }
        return departmentRepository.searchAll(warehouseId, normalizeQ(q), status, pageable);
    }

    @Transactional(readOnly = true)
    public Map<UUID, Warehouse> warehousesByIds(Collection<UUID> warehouseIds) {
        return warehouseRepository.findAllById(warehouseIds).stream()
                .filter(w -> w.getDeletedAt() == null)
                .collect(Collectors.toMap(Warehouse::getId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public Department get(UUID id) {
        return departmentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
    }

    @Transactional
    public Department create(UUID warehouseId, CreateDepartmentCommand command) {
        warehouseService.requireActive(warehouseId);
        String code = requireCode(command.code());
        if (departmentRepository.existsByWarehouseIdAndCodeIgnoreCaseAndDeletedAtIsNull(warehouseId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Department code already exists");
        }
        Department d = new Department();
        d.setWarehouseId(warehouseId);
        d.setCode(code);
        d.setName(requireName(command.name()));
        applyMutable(d, command);
        return departmentRepository.save(d);
    }

    @Transactional
    public Department update(UUID id, UpdateDepartmentCommand command) {
        Department d = get(id);
        if (command.code() != null && !command.code().isBlank()) {
            String code = command.code().trim().toUpperCase();
            if (departmentRepository.existsByWarehouseIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    d.getWarehouseId(), code, d.getId())) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Department code already exists");
            }
            d.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            d.setName(command.name().trim());
        }
        applyMutable(d, command);
        return departmentRepository.save(d);
    }

    @Transactional
    public void softDelete(UUID id) {
        Department d = get(id);
        long positions = positionRepository.countByDepartmentIdAndDeletedAtIsNull(id);
        if (positions > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "Cannot delete department with active positions"
            );
        }
        d.setDeletedAt(Instant.now());
        d.setStatus(DepartmentStatus.INACTIVE);
        departmentRepository.save(d);
    }

    private void applyMutable(Department d, DepartmentWritable command) {
        if (command.status() != null) {
            d.setStatus(command.status());
        }
        if (command.functionType() != null) {
            d.setFunctionType(command.functionType());
        }
        if (command.floorZone() != null) {
            d.setFloorZone(blankToNull(command.floorZone()));
        }
        if (command.costCenter() != null) {
            d.setCostCenter(blankToNull(command.costCenter()));
        }
        if (command.managerTitle() != null) {
            d.setManagerTitle(blankToNull(command.managerTitle()));
        }
        if (command.headcountTarget() != null) {
            d.setHeadcountTarget(command.headcountTarget());
        }
        if (command.notes() != null) {
            d.setNotes(command.notes());
        }
    }

    private static String requireCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "code is required");
        }
        return code.trim().toUpperCase();
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
        }
        return name.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
