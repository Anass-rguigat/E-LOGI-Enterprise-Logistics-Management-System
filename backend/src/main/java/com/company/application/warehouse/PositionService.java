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
public class PositionService {

    private final PositionRepository positionRepository;
    private final DepartmentService departmentService;
    private final DepartmentRepository departmentRepository;
    private final WarehouseRepository warehouseRepository;

    public PositionService(
            PositionRepository positionRepository,
            DepartmentService departmentService,
            DepartmentRepository departmentRepository,
            WarehouseRepository warehouseRepository
    ) {
        this.positionRepository = positionRepository;
        this.departmentService = departmentService;
        this.departmentRepository = departmentRepository;
        this.warehouseRepository = warehouseRepository;
    }

    @Transactional(readOnly = true)
    public Page<Position> search(UUID departmentId, String q, PositionStatus status, Pageable pageable) {
        departmentService.get(departmentId);
        return positionRepository.searchByDepartment(departmentId, normalizeQ(q), status, pageable);
    }

    @Transactional(readOnly = true)
    public Page<Position> searchAll(UUID departmentId, String q, PositionStatus status, Pageable pageable) {
        if (departmentId != null) {
            departmentService.get(departmentId);
        }
        return positionRepository.searchAll(departmentId, normalizeQ(q), status, pageable);
    }

    @Transactional(readOnly = true)
    public Map<UUID, Department> departmentsByIds(Collection<UUID> departmentIds) {
        return departmentRepository.findAllById(departmentIds).stream()
                .filter(d -> d.getDeletedAt() == null)
                .collect(Collectors.toMap(Department::getId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public Map<UUID, Warehouse> warehousesByIds(Collection<UUID> warehouseIds) {
        return warehouseRepository.findAllById(warehouseIds).stream()
                .filter(w -> w.getDeletedAt() == null)
                .collect(Collectors.toMap(Warehouse::getId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public Position get(UUID id) {
        return positionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Position not found"));
    }

    @Transactional
    public Position create(UUID departmentId, CreatePositionCommand command) {
        departmentService.get(departmentId);
        String code = requireCode(command.code());
        if (positionRepository.existsByDepartmentIdAndCodeIgnoreCaseAndDeletedAtIsNull(departmentId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Position code already exists");
        }
        Position p = new Position();
        p.setDepartmentId(departmentId);
        p.setCode(code);
        p.setName(requireName(command.name()));
        applyMutable(p, command);
        return positionRepository.save(p);
    }

    @Transactional
    public Position update(UUID id, UpdatePositionCommand command) {
        Position p = get(id);
        if (command.code() != null && !command.code().isBlank()) {
            String code = command.code().trim().toUpperCase();
            if (positionRepository.existsByDepartmentIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    p.getDepartmentId(), code, p.getId())) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Position code already exists");
            }
            p.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            p.setName(command.name().trim());
        }
        applyMutable(p, command);
        return positionRepository.save(p);
    }

    @Transactional
    public void softDelete(UUID id) {
        Position p = get(id);
        p.setDeletedAt(Instant.now());
        p.setStatus(PositionStatus.INACTIVE);
        positionRepository.save(p);
    }

    private void applyMutable(Position p, PositionWritable command) {
        if (command.status() != null) {
            p.setStatus(command.status());
        }
        if (command.jobFamily() != null) {
            p.setJobFamily(command.jobFamily());
        }
        if (command.seniorityLevel() != null) {
            p.setSeniorityLevel(command.seniorityLevel());
        }
        if (command.supervisory() != null) {
            p.setSupervisory(command.supervisory());
        }
        if (command.requiresForkliftCertification() != null) {
            p.setRequiresForkliftCertification(command.requiresForkliftCertification());
        }
        if (command.requiresHazmatTraining() != null) {
            p.setRequiresHazmatTraining(command.requiresHazmatTraining());
        }
        if (command.headcountPlanned() != null) {
            p.setHeadcountPlanned(command.headcountPlanned());
        }
        if (command.shiftPattern() != null) {
            p.setShiftPattern(command.shiftPattern());
        }
        if (command.description() != null) {
            p.setDescription(command.description());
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
}
