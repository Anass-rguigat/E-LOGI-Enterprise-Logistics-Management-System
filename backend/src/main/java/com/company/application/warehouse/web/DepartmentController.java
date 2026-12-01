package com.company.application.warehouse.web;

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
import org.springframework.security.access.prepost.PreAuthorize;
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

import com.company.application.authorization.Permissions;
import com.company.application.warehouse.CreateDepartmentCommand;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentService;
import com.company.application.warehouse.DepartmentStatus;
import com.company.application.warehouse.UpdateDepartmentCommand;
import com.company.application.warehouse.Warehouse;

@RestController
@RequestMapping("/api/v1")
public class DepartmentController {

    private final DepartmentService departmentService;

    public DepartmentController(DepartmentService departmentService) {
        this.departmentService = departmentService;
    }

    @GetMapping("/departments")
    @PreAuthorize("hasAuthority('" + Permissions.DEPARTMENT_READ + "')")
    @Transactional(readOnly = true)
    public Page<DepartmentResponse> listAll(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) DepartmentStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<Department> page = departmentService.searchAll(warehouseId, q, status, pageable);
        Set<UUID> warehouseIds = page.getContent().stream()
                .map(Department::getWarehouseId)
                .collect(Collectors.toSet());
        Map<UUID, Warehouse> warehouses = departmentService.warehousesByIds(warehouseIds);
        return page.map(d -> DepartmentResponse.from(d, warehouses.get(d.getWarehouseId())));
    }

    @GetMapping("/warehouses/{warehouseId}/departments")
    @PreAuthorize("hasAuthority('" + Permissions.DEPARTMENT_READ + "')")
    @Transactional(readOnly = true)
    public Page<DepartmentResponse> list(
            @PathVariable UUID warehouseId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) DepartmentStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return departmentService.search(warehouseId, q, status, pageable).map(DepartmentResponse::from);
    }

    @PostMapping("/warehouses/{warehouseId}/departments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.DEPARTMENT_CREATE + "')")
    public DepartmentResponse create(
            @PathVariable UUID warehouseId,
            @Valid @RequestBody DepartmentRequest request
    ) {
        return DepartmentResponse.from(departmentService.create(warehouseId, toCreate(request)));
    }

    @GetMapping("/departments/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.DEPARTMENT_READ + "')")
    @Transactional(readOnly = true)
    public DepartmentResponse get(@PathVariable UUID id) {
        Department d = departmentService.get(id);
        Map<UUID, Warehouse> warehouses = departmentService.warehousesByIds(Set.of(d.getWarehouseId()));
        return DepartmentResponse.from(d, warehouses.get(d.getWarehouseId()));
    }

    @PutMapping("/departments/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.DEPARTMENT_UPDATE + "')")
    public DepartmentResponse update(@PathVariable UUID id, @Valid @RequestBody DepartmentRequest request) {
        return DepartmentResponse.from(departmentService.update(id, toUpdate(request)));
    }

    @DeleteMapping("/departments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.DEPARTMENT_DELETE + "')")
    public void delete(@PathVariable UUID id) {
        departmentService.softDelete(id);
    }

    private static CreateDepartmentCommand toCreate(DepartmentRequest r) {
        return new CreateDepartmentCommand(
                r.code(), r.name(), r.status(), r.functionType(),
                r.floorZone(), r.costCenter(), r.managerTitle(), r.headcountTarget(), r.notes()
        );
    }

    private static UpdateDepartmentCommand toUpdate(DepartmentRequest r) {
        return new UpdateDepartmentCommand(
                r.code(), r.name(), r.status(), r.functionType(),
                r.floorZone(), r.costCenter(), r.managerTitle(), r.headcountTarget(), r.notes()
        );
    }
}
