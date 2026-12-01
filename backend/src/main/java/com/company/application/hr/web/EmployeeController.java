package com.company.application.hr.web;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.administration.web.AdminUserResponse;
import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.PermissionQueryService;
import com.company.application.authorization.Permissions;
import com.company.application.hr.CreateEmployeeCommand;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeService;
import com.company.application.hr.EmploymentStatus;
import com.company.application.hr.UpdateEmployeeCommand;
import com.company.application.user.User;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.Warehouse;

@RestController
@RequestMapping("/api/v1/employees")
public class EmployeeController {

    private final EmployeeService employeeService;
    private final PermissionQueryService permissionQueryService;

    public EmployeeController(
            EmployeeService employeeService,
            PermissionQueryService permissionQueryService
    ) {
        this.employeeService = employeeService;
        this.permissionQueryService = permissionQueryService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_READ + "')")
    @Transactional(readOnly = true)
    public Page<EmployeeResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) EmploymentStatus status,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID departmentId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return enrich(employeeService.search(q, status, warehouseId, departmentId, pageable));
    }

    @GetMapping("/unlinked")
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_READ + "')")
    @Transactional(readOnly = true)
    public Page<EmployeeResponse> unlinked(
            @RequestParam(required = false) String q,
            @PageableDefault(size = 50, sort = "lastName", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return enrich(employeeService.searchUnlinked(q, pageable));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_CREATE + "')")
    public EmployeeResponse create(@Valid @RequestBody EmployeeRequest request) {
        return toResponse(employeeService.create(toCreate(request)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_READ + "')")
    @Transactional(readOnly = true)
    public EmployeeResponse get(@PathVariable UUID id) {
        return toResponse(employeeService.get(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_UPDATE + "')")
    public EmployeeResponse update(@PathVariable UUID id, @Valid @RequestBody EmployeeRequest request) {
        return toResponse(employeeService.update(id, toUpdate(request)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_DELETE + "')")
    public void delete(@PathVariable UUID id) {
        employeeService.softDelete(id);
    }

    @PostMapping(path = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_UPDATE + "')")
    public EmployeeResponse uploadPhoto(@PathVariable UUID id, @RequestParam("file") MultipartFile file) {
        return toResponse(employeeService.uploadPhoto(id, file));
    }

    @DeleteMapping("/{id}/photo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_UPDATE + "')")
    public void clearPhoto(@PathVariable UUID id) {
        employeeService.clearPhoto(id);
    }

    @PostMapping("/{id}/provision-user")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(
            "hasAuthority('" + Permissions.EMPLOYEE_PROVISION_USER + "') and hasAuthority('"
                    + Permissions.USER_CREATE + "')"
    )
    public AdminUserResponse provisionUser(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ProvisionUserRequest request
    ) {
        UUID actorId = principal != null ? principal.getUser().getId() : null;
        List<String> roleCodes = request != null ? request.roleCodes() : null;
        User user = employeeService.provisionUser(actorId, id, roleCodes);
        List<String> roles = permissionQueryService.findRoleCodes(user.getId());
        List<String> permissions = permissionQueryService.findPermissionCodes(user.getId());
        return AdminUserResponse.from(user, roles, permissions, id);
    }

    private Page<EmployeeResponse> enrich(Page<Employee> page) {
        Set<UUID> warehouseIds = page.getContent().stream().map(Employee::getWarehouseId).collect(Collectors.toSet());
        Set<UUID> departmentIds = page.getContent().stream().map(Employee::getDepartmentId).collect(Collectors.toSet());
        Set<UUID> positionIds = page.getContent().stream().map(Employee::getPositionId).collect(Collectors.toSet());
        Map<UUID, Warehouse> warehouses = employeeService.warehousesByIds(warehouseIds);
        Map<UUID, Department> departments = employeeService.departmentsByIds(departmentIds);
        Map<UUID, Position> positions = employeeService.positionsByIds(positionIds);
        return page.map(e -> EmployeeResponse.from(
                e,
                warehouses.get(e.getWarehouseId()),
                departments.get(e.getDepartmentId()),
                positions.get(e.getPositionId())
        ));
    }

    private EmployeeResponse toResponse(Employee e) {
        Map<UUID, Warehouse> warehouses = employeeService.warehousesByIds(Set.of(e.getWarehouseId()));
        Map<UUID, Department> departments = employeeService.departmentsByIds(Set.of(e.getDepartmentId()));
        Map<UUID, Position> positions = employeeService.positionsByIds(Set.of(e.getPositionId()));
        return EmployeeResponse.from(
                e,
                warehouses.get(e.getWarehouseId()),
                departments.get(e.getDepartmentId()),
                positions.get(e.getPositionId())
        );
    }

    private static CreateEmployeeCommand toCreate(EmployeeRequest r) {
        return new CreateEmployeeCommand(
                null, r.firstName(), r.lastName(), r.maidenName(),
                r.email(), r.personalEmail(), r.phone(), r.mobile(), r.dateOfBirth(), r.gender(),
                r.nationalId(), r.nationality(), r.addressLine1(), r.addressLine2(),
                r.city(), r.region(), r.postalCode(), r.countryCode(),
                null, null, r.contractType(), r.employmentStatus(),
                r.warehouseId(), r.departmentId(), r.positionId(), r.managerEmployeeId(),
                r.shiftPattern(), null, r.notes()
        );
    }

    private static UpdateEmployeeCommand toUpdate(EmployeeRequest r) {
        return new UpdateEmployeeCommand(
                null, r.firstName(), r.lastName(), r.maidenName(),
                r.email(), r.personalEmail(), r.phone(), r.mobile(), r.dateOfBirth(), r.gender(),
                r.nationalId(), r.nationality(), r.addressLine1(), r.addressLine2(),
                r.city(), r.region(), r.postalCode(), r.countryCode(),
                null, null, r.contractType(), r.employmentStatus(),
                r.warehouseId(), r.departmentId(), r.positionId(), r.managerEmployeeId(),
                r.shiftPattern(), null, r.notes()
        );
    }
}
