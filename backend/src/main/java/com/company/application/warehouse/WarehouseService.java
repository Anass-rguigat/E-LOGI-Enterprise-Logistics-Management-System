package com.company.application.warehouse;

import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.Objects;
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
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;

@Service
public class WarehouseService {

    private final WarehouseRepository warehouseRepository;
    private final DepartmentRepository departmentRepository;
    private final OrganisationService organisationService;
    private final EmployeeRepository employeeRepository;

    public WarehouseService(
            WarehouseRepository warehouseRepository,
            DepartmentRepository departmentRepository,
            OrganisationService organisationService,
            EmployeeRepository employeeRepository
    ) {
        this.warehouseRepository = warehouseRepository;
        this.departmentRepository = departmentRepository;
        this.organisationService = organisationService;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public Page<Warehouse> search(String q, WarehouseStatus status, Pageable pageable) {
        return warehouseRepository.search(normalizeQ(q), status, pageable);
    }

    @Transactional(readOnly = true)
    public Warehouse get(UUID id) {
        return warehouseRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));
    }

    /** Structure / putaway mutations require an ACTIVE warehouse. */
    @Transactional(readOnly = true)
    public Warehouse requireActive(UUID id) {
        Warehouse warehouse = get(id);
        if (warehouse.getStatus() != WarehouseStatus.ACTIVE) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Warehouse is " + warehouse.getStatus()
                            + " — structure and occupancy changes are blocked"
            );
        }
        return warehouse;
    }

    @Transactional(readOnly = true)
    public Map<UUID, Employee> managersByIds(Collection<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }
        return employeeRepository.findAllById(ids.stream().filter(Objects::nonNull).toList()).stream()
                .filter(e -> e.getDeletedAt() == null)
                .collect(Collectors.toMap(Employee::getId, Function.identity()));
    }

    @Transactional
    public Warehouse create(CreateWarehouseCommand command) {
        Organisation org = organisationService.getSingleton();
        String code = requireCode(command.code());
        if (warehouseRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(org.getId(), code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Warehouse code already exists");
        }
        Warehouse w = new Warehouse();
        w.setOrganisationId(org.getId());
        w.setCode(code);
        w.setName(requireName(command.name()));
        applyMutable(w, command);
        Warehouse saved = warehouseRepository.save(w);
        saved.setManagerEmployeeId(resolveManager(saved.getId(), command.managerEmployeeId()));
        return warehouseRepository.save(saved);
    }

    @Transactional
    public Warehouse update(UUID id, UpdateWarehouseCommand command) {
        Warehouse w = get(id);
        if (command.code() != null && !command.code().isBlank()) {
            String code = command.code().trim().toUpperCase();
            if (warehouseRepository.existsByOrganisationIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    w.getOrganisationId(), code, w.getId())) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Warehouse code already exists");
            }
            w.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            w.setName(command.name().trim());
        }
        applyMutable(w, command);
        w.setManagerEmployeeId(resolveManager(w.getId(), command.managerEmployeeId()));
        return warehouseRepository.save(w);
    }

    @Transactional
    public void softDelete(UUID id) {
        Warehouse w = get(id);
        long deps = departmentRepository.countByWarehouseIdAndDeletedAtIsNull(id);
        if (deps > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "Cannot delete warehouse with active departments"
            );
        }
        w.setDeletedAt(Instant.now());
        w.setStatus(WarehouseStatus.INACTIVE);
        w.setManagerEmployeeId(null);
        warehouseRepository.save(w);
    }

    private UUID resolveManager(UUID warehouseId, UUID managerEmployeeId) {
        if (managerEmployeeId == null) {
            return null;
        }
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(managerEmployeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Manager employee not found"));
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Warehouse manager must be an active employee"
            );
        }
        if (!warehouseId.equals(employee.getWarehouseId())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Warehouse manager must be assigned to this warehouse"
            );
        }
        return employee.getId();
    }

    private void applyMutable(Warehouse w, WarehouseWritable command) {
        if (command.status() != null) {
            w.setStatus(command.status());
        }
        if (command.addressLine1() != null) {
            w.setAddressLine1(blankToNull(command.addressLine1()));
        }
        if (command.addressLine2() != null) {
            w.setAddressLine2(blankToNull(command.addressLine2()));
        }
        if (command.city() != null) {
            w.setCity(blankToNull(command.city()));
        }
        if (command.region() != null) {
            w.setRegion(blankToNull(command.region()));
        }
        if (command.postalCode() != null) {
            w.setPostalCode(blankToNull(command.postalCode()));
        }
        if (command.countryCode() != null) {
            String cc = blankToNull(command.countryCode());
            w.setCountryCode(cc == null ? null : cc.toUpperCase());
        }
        if (command.latitude() != null) {
            w.setLatitude(command.latitude());
        }
        if (command.longitude() != null) {
            w.setLongitude(command.longitude());
        }
        if (command.timezone() != null && !command.timezone().isBlank()) {
            w.setTimezone(command.timezone().trim());
        }
        if (command.totalAreaSqm() != null) {
            w.setTotalAreaSqm(command.totalAreaSqm());
        }
        if (command.storageCapacityM3() != null) {
            w.setStorageCapacityM3(command.storageCapacityM3());
        }
        if (command.dockDoorCount() != null) {
            w.setDockDoorCount(command.dockDoorCount());
        }
        if (command.operatingHours() != null) {
            w.setOperatingHours(blankToNull(command.operatingHours()));
        }
        if (command.contactName() != null) {
            w.setContactName(blankToNull(command.contactName()));
        }
        if (command.contactEmail() != null) {
            w.setContactEmail(blankToNull(command.contactEmail()));
        }
        if (command.contactPhone() != null) {
            w.setContactPhone(blankToNull(command.contactPhone()));
        }
        if (command.notes() != null) {
            w.setNotes(command.notes());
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
