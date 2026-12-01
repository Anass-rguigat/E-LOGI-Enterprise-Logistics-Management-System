package com.company.application.product.web;

import java.util.List;
import java.util.UUID;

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
import com.company.application.product.ProductCommands.UpsertUnitCommand;
import com.company.application.product.UnitOfMeasureService;

@RestController
@RequestMapping("/api/v1/units-of-measure")
public class UnitOfMeasureController {

    private final UnitOfMeasureService unitOfMeasureService;

    public UnitOfMeasureController(UnitOfMeasureService unitOfMeasureService) {
        this.unitOfMeasureService = unitOfMeasureService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public Page<UnitOfMeasureResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @PageableDefault(size = 50, sort = "code", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return unitOfMeasureService.search(q, active, pageable).map(UnitOfMeasureResponse::from);
    }

    @GetMapping("/active")
    @PreAuthorize(
            "hasAuthority('" + Permissions.PRODUCT_READ + "') or hasAuthority('"
                    + Permissions.PRODUCT_CREATE + "') or hasAuthority('"
                    + Permissions.PRODUCT_UPDATE + "')"
    )
    @Transactional(readOnly = true)
    public List<UnitOfMeasureResponse> listActive() {
        return unitOfMeasureService.listActive().stream().map(UnitOfMeasureResponse::from).toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public UnitOfMeasureResponse get(@PathVariable UUID id) {
        return UnitOfMeasureResponse.from(unitOfMeasureService.get(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public UnitOfMeasureResponse create(@Valid @RequestBody UnitOfMeasureRequest request) {
        return UnitOfMeasureResponse.from(unitOfMeasureService.create(toCommand(request)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public UnitOfMeasureResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody UnitOfMeasureRequest request
    ) {
        return UnitOfMeasureResponse.from(unitOfMeasureService.update(id, toCommand(request)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public void delete(@PathVariable UUID id) {
        unitOfMeasureService.softDelete(id);
    }

    private static UpsertUnitCommand toCommand(UnitOfMeasureRequest r) {
        return new UpsertUnitCommand(r.code(), r.name(), r.description(), r.active());
    }
}
