package com.company.application.warehouse.web;

import java.util.Map;
import java.util.Objects;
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
import com.company.application.hr.Employee;
import com.company.application.warehouse.CreateWarehouseCommand;
import com.company.application.warehouse.UpdateWarehouseCommand;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseService;
import com.company.application.warehouse.WarehouseStatus;

@RestController
@RequestMapping("/api/v1/warehouses")
public class WarehouseController {

    private final WarehouseService warehouseService;

    public WarehouseController(WarehouseService warehouseService) {
        this.warehouseService = warehouseService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.WAREHOUSE_READ + "')")
    @Transactional(readOnly = true)
    public Page<WarehouseResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) WarehouseStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<Warehouse> page = warehouseService.search(q, status, pageable);
        Map<UUID, Employee> managers = warehouseService.managersByIds(
                page.getContent().stream()
                        .map(Warehouse::getManagerEmployeeId)
                        .filter(Objects::nonNull)
                        .collect(Collectors.toSet())
        );
        return page.map(w -> WarehouseResponse.from(
                w,
                w.getManagerEmployeeId() == null ? null : managers.get(w.getManagerEmployeeId())
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.WAREHOUSE_READ + "')")
    @Transactional(readOnly = true)
    public WarehouseResponse get(@PathVariable UUID id) {
        Warehouse w = warehouseService.get(id);
        return WarehouseResponse.from(w, managerOf(w));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.WAREHOUSE_CREATE + "')")
    public WarehouseResponse create(@Valid @RequestBody WarehouseRequest request) {
        Warehouse w = warehouseService.create(toCreate(request));
        return WarehouseResponse.from(w, managerOf(w));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.WAREHOUSE_UPDATE + "')")
    public WarehouseResponse update(@PathVariable UUID id, @Valid @RequestBody WarehouseRequest request) {
        Warehouse w = warehouseService.update(id, toUpdate(request));
        return WarehouseResponse.from(w, managerOf(w));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.WAREHOUSE_DELETE + "')")
    public void delete(@PathVariable UUID id) {
        warehouseService.softDelete(id);
    }

    private Employee managerOf(Warehouse w) {
        if (w.getManagerEmployeeId() == null) {
            return null;
        }
        return warehouseService.managersByIds(Set.of(w.getManagerEmployeeId()))
                .get(w.getManagerEmployeeId());
    }

    private static CreateWarehouseCommand toCreate(WarehouseRequest r) {
        return new CreateWarehouseCommand(
                r.code(), r.name(), r.status(),
                r.addressLine1(), r.addressLine2(), r.city(), r.region(), r.postalCode(), r.countryCode(),
                r.latitude(), r.longitude(), r.timezone(),
                r.totalAreaSqm(), r.storageCapacityM3(), r.dockDoorCount(),
                r.operatingHours(), r.contactName(), r.contactEmail(), r.contactPhone(),
                r.managerEmployeeId(), r.notes()
        );
    }

    private static UpdateWarehouseCommand toUpdate(WarehouseRequest r) {
        return new UpdateWarehouseCommand(
                r.code(), r.name(), r.status(),
                r.addressLine1(), r.addressLine2(), r.city(), r.region(), r.postalCode(), r.countryCode(),
                r.latitude(), r.longitude(), r.timezone(),
                r.totalAreaSqm(), r.storageCapacityM3(), r.dockDoorCount(),
                r.operatingHours(), r.contactName(), r.contactEmail(), r.contactPhone(),
                r.managerEmployeeId(), r.notes()
        );
    }
}
