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
import com.company.application.warehouse.CreatePositionCommand;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionService;
import com.company.application.warehouse.PositionStatus;
import com.company.application.warehouse.UpdatePositionCommand;
import com.company.application.warehouse.Warehouse;

@RestController
@RequestMapping("/api/v1")
public class PositionController {

    private final PositionService positionService;

    public PositionController(PositionService positionService) {
        this.positionService = positionService;
    }

    @GetMapping("/positions")
    @PreAuthorize("hasAuthority('" + Permissions.POSITION_READ + "')")
    @Transactional(readOnly = true)
    public Page<PositionResponse> listAll(
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) PositionStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<Position> page = positionService.searchAll(departmentId, q, status, pageable);
        return enrich(page);
    }

    @GetMapping("/departments/{departmentId}/positions")
    @PreAuthorize("hasAuthority('" + Permissions.POSITION_READ + "')")
    @Transactional(readOnly = true)
    public Page<PositionResponse> list(
            @PathVariable UUID departmentId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) PositionStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return positionService.search(departmentId, q, status, pageable).map(PositionResponse::from);
    }

    @PostMapping("/departments/{departmentId}/positions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.POSITION_CREATE + "')")
    public PositionResponse create(
            @PathVariable UUID departmentId,
            @Valid @RequestBody PositionRequest request
    ) {
        return PositionResponse.from(positionService.create(departmentId, toCreate(request)));
    }

    @GetMapping("/positions/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.POSITION_READ + "')")
    @Transactional(readOnly = true)
    public PositionResponse get(@PathVariable UUID id) {
        Position p = positionService.get(id);
        Map<UUID, Department> departments = positionService.departmentsByIds(Set.of(p.getDepartmentId()));
        Department department = departments.get(p.getDepartmentId());
        Warehouse warehouse = null;
        if (department != null) {
            warehouse = positionService.warehousesByIds(Set.of(department.getWarehouseId()))
                    .get(department.getWarehouseId());
        }
        return PositionResponse.from(p, department, warehouse);
    }

    @PutMapping("/positions/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.POSITION_UPDATE + "')")
    public PositionResponse update(@PathVariable UUID id, @Valid @RequestBody PositionRequest request) {
        return PositionResponse.from(positionService.update(id, toUpdate(request)));
    }

    @DeleteMapping("/positions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.POSITION_DELETE + "')")
    public void delete(@PathVariable UUID id) {
        positionService.softDelete(id);
    }

    private Page<PositionResponse> enrich(Page<Position> page) {
        Set<UUID> departmentIds = page.getContent().stream()
                .map(Position::getDepartmentId)
                .collect(Collectors.toSet());
        Map<UUID, Department> departments = positionService.departmentsByIds(departmentIds);
        Set<UUID> warehouseIds = departments.values().stream()
                .map(Department::getWarehouseId)
                .collect(Collectors.toSet());
        Map<UUID, Warehouse> warehouses = positionService.warehousesByIds(warehouseIds);
        return page.map(p -> {
            Department department = departments.get(p.getDepartmentId());
            Warehouse warehouse = department == null
                    ? null
                    : warehouses.get(department.getWarehouseId());
            return PositionResponse.from(p, department, warehouse);
        });
    }

    private static CreatePositionCommand toCreate(PositionRequest r) {
        return new CreatePositionCommand(
                r.code(), r.name(), r.status(), r.jobFamily(), r.seniorityLevel(),
                r.supervisory(), r.requiresForkliftCertification(), r.requiresHazmatTraining(),
                r.headcountPlanned(), r.shiftPattern(), r.description()
        );
    }

    private static UpdatePositionCommand toUpdate(PositionRequest r) {
        return new UpdatePositionCommand(
                r.code(), r.name(), r.status(), r.jobFamily(), r.seniorityLevel(),
                r.supervisory(), r.requiresForkliftCertification(), r.requiresHazmatTraining(),
                r.headcountPlanned(), r.shiftPattern(), r.description()
        );
    }
}
