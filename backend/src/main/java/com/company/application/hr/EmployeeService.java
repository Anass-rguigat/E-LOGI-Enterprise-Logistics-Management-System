package com.company.application.hr;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.administration.AdminUserService;
import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;
import com.company.application.user.CreateUserCommand;
import com.company.application.user.User;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentRepository;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionRepository;
import com.company.application.warehouse.ShiftPattern;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final WarehouseRepository warehouseRepository;
    private final DepartmentRepository departmentRepository;
    private final PositionRepository positionRepository;
    private final FileStorageService fileStorageService;
    private final AdminUserService adminUserService;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            WarehouseRepository warehouseRepository,
            DepartmentRepository departmentRepository,
            PositionRepository positionRepository,
            FileStorageService fileStorageService,
            AdminUserService adminUserService
    ) {
        this.employeeRepository = employeeRepository;
        this.warehouseRepository = warehouseRepository;
        this.departmentRepository = departmentRepository;
        this.positionRepository = positionRepository;
        this.fileStorageService = fileStorageService;
        this.adminUserService = adminUserService;
    }

    @Transactional(readOnly = true)
    public Page<Employee> search(
            String q,
            EmploymentStatus status,
            UUID warehouseId,
            UUID departmentId,
            Pageable pageable
    ) {
        return employeeRepository.search(normalizeQ(q), status, warehouseId, departmentId, pageable);
    }

    @Transactional(readOnly = true)
    public Page<Employee> searchUnlinked(String q, Pageable pageable) {
        return employeeRepository.searchUnlinked(normalizeQ(q), pageable);
    }

    @Transactional(readOnly = true)
    public Employee get(UUID id) {
        return employeeRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
    }

    @Transactional(readOnly = true)
    public Optional<Employee> findByUserId(UUID userId) {
        return employeeRepository.findByUserIdAndDeletedAtIsNull(userId);
    }

    @Transactional
    public Employee create(CreateEmployeeCommand command) {
        requirePlacement(command.warehouseId(), command.departmentId(), command.positionId());
        String number = nextEmployeeNumber();
        String email = requireEmail(command.email());
        if (employeeRepository.existsByEmailIgnoreCaseActive(email)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Employee email already exists");
        }
        validateManager(command.managerEmployeeId(), null);

        Employee e = new Employee();
        e.setEmployeeNumber(number);
        e.setFirstName(requireName(command.firstName(), "firstName"));
        e.setLastName(requireName(command.lastName(), "lastName"));
        e.setEmail(email);
        e.setWarehouseId(command.warehouseId());
        e.setDepartmentId(command.departmentId());
        e.setPositionId(command.positionId());
        if (command.managerEmployeeId() != null) {
            validateManager(command.managerEmployeeId(), null);
            e.setManagerEmployeeId(command.managerEmployeeId());
        }
        if (command.gender() != null) {
            e.setGender(command.gender());
        }
        if (command.contractType() != null) {
            e.setContractType(command.contractType());
        }
        if (command.employmentStatus() != null) {
            e.setEmploymentStatus(command.employmentStatus());
        }
        if (command.shiftPattern() != null) {
            e.setShiftPattern(command.shiftPattern());
        }
        applyMutable(e, command);
        return employeeRepository.save(e);
    }

    @Transactional
    public Employee update(UUID id, UpdateEmployeeCommand command) {
        Employee e = get(id);
        if (command.warehouseId() != null && command.departmentId() != null && command.positionId() != null) {
            requirePlacement(command.warehouseId(), command.departmentId(), command.positionId());
        }
        if (command.firstName() != null && !command.firstName().isBlank()) {
            e.setFirstName(command.firstName().trim());
        }
        if (command.lastName() != null && !command.lastName().isBlank()) {
            e.setLastName(command.lastName().trim());
        }
        if (command.email() != null && !command.email().isBlank()) {
            String email = command.email().trim().toLowerCase(Locale.ROOT);
            if (employeeRepository.existsByEmailIgnoreCaseActiveExcluding(email, id)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Employee email already exists");
            }
            e.setEmail(email);
        }
        if (command.managerEmployeeId() != null) {
            validateManager(command.managerEmployeeId(), id);
            e.setManagerEmployeeId(command.managerEmployeeId());
        } else {
            e.setManagerEmployeeId(null);
        }
        applyMutable(e, command);
        return employeeRepository.save(e);
    }

    @Transactional
    public void softDelete(UUID id) {
        Employee e = get(id);
        e.setDeletedAt(Instant.now());
        e.setEmploymentStatus(EmploymentStatus.TERMINATED);
        employeeRepository.save(e);
    }

    @Transactional
    public Employee uploadPhoto(UUID id, MultipartFile file) {
        Employee e = get(id);
        UUID previous = e.getPhotoFileId();
        StoredFile stored = fileStorageService.storeImage(file);
        e.setPhotoFileId(stored.getId());
        Employee saved = employeeRepository.save(e);
        if (previous != null) {
            try {
                fileStorageService.delete(previous);
            } catch (RuntimeException ignored) {
                // previous file may already be gone
            }
        }
        return saved;
    }

    @Transactional
    public Employee clearPhoto(UUID id) {
        Employee e = get(id);
        UUID previous = e.getPhotoFileId();
        e.setPhotoFileId(null);
        Employee saved = employeeRepository.save(e);
        if (previous != null) {
            try {
                fileStorageService.delete(previous);
            } catch (RuntimeException ignored) {
                // ignore
            }
        }
        return saved;
    }

    @Transactional
    public Employee linkUser(UUID employeeId, UUID userId) {
        Employee e = get(employeeId);
        if (e.getUserId() != null) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Employee is already linked to a user");
        }
        if (employeeRepository.findByUserIdAndDeletedAtIsNull(userId).isPresent()) {
            throw new ApplicationException(ErrorCode.CONFLICT, "User is already linked to an employee");
        }
        e.setUserId(userId);
        return employeeRepository.save(e);
    }

    @Transactional
    public User provisionUser(UUID actorUserId, UUID employeeId, List<String> roleCodes) {
        Employee e = get(employeeId);
        if (e.getUserId() != null) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Employee is already linked to a user");
        }
        Warehouse warehouse = warehouseRepository.findByIdAndDeletedAtIsNull(e.getWarehouseId())
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));

        CreateUserCommand command = new CreateUserCommand(
                e.getEmail(),
                e.getFirstName(),
                e.getLastName(),
                firstNonBlank(e.getMobile(), e.getPhone()),
                null,
                warehouse.getTimezone(),
                null,
                null,
                null,
                e.getCity(),
                e.getCountryCode(),
                null,
                e.getRegion(),
                e.getPostalCode()
        );
        User user = adminUserService.createUser(actorUserId, command, roleCodes);
        e.setUserId(user.getId());
        employeeRepository.save(e);
        return user;
    }

    @Transactional(readOnly = true)
    public Map<UUID, Warehouse> warehousesByIds(Collection<UUID> ids) {
        return warehouseRepository.findAllById(ids).stream()
                .filter(w -> w.getDeletedAt() == null)
                .collect(Collectors.toMap(Warehouse::getId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public Map<UUID, Department> departmentsByIds(Collection<UUID> ids) {
        return departmentRepository.findAllById(ids).stream()
                .filter(d -> d.getDeletedAt() == null)
                .collect(Collectors.toMap(Department::getId, Function.identity()));
    }

    @Transactional(readOnly = true)
    public Map<UUID, Position> positionsByIds(Collection<UUID> ids) {
        return positionRepository.findAllById(ids).stream()
                .filter(p -> p.getDeletedAt() == null)
                .collect(Collectors.toMap(Position::getId, Function.identity()));
    }

    private void requirePlacement(UUID warehouseId, UUID departmentId, UUID positionId) {
        if (warehouseId == null || departmentId == null || positionId == null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "warehouseId, departmentId and positionId are required"
            );
        }
        Warehouse warehouse = warehouseRepository.findByIdAndDeletedAtIsNull(warehouseId)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));
        Department department = departmentRepository.findByIdAndDeletedAtIsNull(departmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        Position position = positionRepository.findByIdAndDeletedAtIsNull(positionId)
                .orElseThrow(() -> new ResourceNotFoundException("Position not found"));
        if (!department.getWarehouseId().equals(warehouse.getId())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Department does not belong to the selected warehouse"
            );
        }
        if (!position.getDepartmentId().equals(department.getId())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Position does not belong to the selected department"
            );
        }
    }

    private void validateManager(UUID managerId, UUID selfId) {
        if (managerId == null) {
            return;
        }
        if (selfId != null && managerId.equals(selfId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee cannot be their own manager");
        }
        get(managerId);
    }

    private void applyMutable(Employee e, EmployeeWritable command) {
        if (command.maidenName() != null) {
            e.setMaidenName(blankToNull(command.maidenName()));
        }
        if (command.personalEmail() != null) {
            e.setPersonalEmail(blankToNull(command.personalEmail()));
        }
        if (command.phone() != null) {
            e.setPhone(blankToNull(command.phone()));
        }
        if (command.mobile() != null) {
            e.setMobile(blankToNull(command.mobile()));
        }
        if (command.dateOfBirth() != null) {
            e.setDateOfBirth(command.dateOfBirth());
        }
        if (command.gender() != null) {
            e.setGender(command.gender());
        }
        if (command.nationalId() != null) {
            e.setNationalId(blankToNull(command.nationalId()));
        }
        if (command.nationality() != null) {
            e.setNationality(blankToNull(command.nationality()));
        }
        if (command.addressLine1() != null) {
            e.setAddressLine1(blankToNull(command.addressLine1()));
        }
        if (command.addressLine2() != null) {
            e.setAddressLine2(blankToNull(command.addressLine2()));
        }
        if (command.city() != null) {
            e.setCity(blankToNull(command.city()));
        }
        if (command.region() != null) {
            e.setRegion(blankToNull(command.region()));
        }
        if (command.postalCode() != null) {
            e.setPostalCode(blankToNull(command.postalCode()));
        }
        if (command.countryCode() != null) {
            String cc = blankToNull(command.countryCode());
            e.setCountryCode(cc == null ? null : cc.toUpperCase(Locale.ROOT));
        }
        if (command.contractType() != null) {
            e.setContractType(command.contractType());
        }
        if (command.employmentStatus() != null) {
            e.setEmploymentStatus(command.employmentStatus());
        }
        if (command.warehouseId() != null) {
            e.setWarehouseId(command.warehouseId());
        }
        if (command.departmentId() != null) {
            e.setDepartmentId(command.departmentId());
        }
        if (command.positionId() != null) {
            e.setPositionId(command.positionId());
        }
        if (command.managerEmployeeId() != null && e.getManagerEmployeeId() == null) {
            e.setManagerEmployeeId(command.managerEmployeeId());
        }
        if (command.shiftPattern() != null) {
            e.setShiftPattern(command.shiftPattern());
        } else if (e.getShiftPattern() == null) {
            e.setShiftPattern(ShiftPattern.DAY);
        }
        if (command.notes() != null) {
            e.setNotes(command.notes());
        }
    }

    private String nextEmployeeNumber() {
        long next = employeeRepository.findMaxEmployeeSequence() + 1;
        String candidate = String.format(Locale.ROOT, "EMP-%05d", next);
        while (employeeRepository.existsByEmployeeNumberIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "EMP-%05d", next);
        }
        return candidate;
    }

    private static String requireEmail(String value) {
        if (value == null || value.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "email is required");
        }
        return value.trim().toLowerCase(Locale.ROOT);
    }

    private static String requireName(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " is required");
        }
        return value.trim();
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

    private static String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) {
            return a.trim();
        }
        if (b != null && !b.isBlank()) {
            return b.trim();
        }
        return null;
    }
}
