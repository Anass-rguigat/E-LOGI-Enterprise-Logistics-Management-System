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
import com.company.application.product.ProductCategoryService;
import com.company.application.product.ProductCommands.UpsertCategoryCommand;

@RestController
@RequestMapping("/api/v1/product-categories")
public class ProductCategoryController {

    private final ProductCategoryService categoryService;

    public ProductCategoryController(ProductCategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public Page<ProductCategoryResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @PageableDefault(size = 50, sort = "name", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return categoryService.search(q, active, pageable).map(ProductCategoryResponse::from);
    }

    @GetMapping("/active")
    @PreAuthorize(
            "hasAuthority('" + Permissions.PRODUCT_READ + "') or hasAuthority('"
                    + Permissions.PRODUCT_CREATE + "') or hasAuthority('"
                    + Permissions.PRODUCT_UPDATE + "')"
    )
    @Transactional(readOnly = true)
    public List<ProductCategoryResponse> listActive() {
        return categoryService.listActive().stream().map(ProductCategoryResponse::from).toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public ProductCategoryResponse get(@PathVariable UUID id) {
        return ProductCategoryResponse.from(categoryService.get(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public ProductCategoryResponse create(@Valid @RequestBody ProductCategoryRequest request) {
        return ProductCategoryResponse.from(categoryService.create(toCommand(request)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public ProductCategoryResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody ProductCategoryRequest request
    ) {
        return ProductCategoryResponse.from(categoryService.update(id, toCommand(request)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public void delete(@PathVariable UUID id) {
        categoryService.softDelete(id);
    }

    private static UpsertCategoryCommand toCommand(ProductCategoryRequest r) {
        return new UpsertCategoryCommand(r.code(), r.name(), r.description(), r.active());
    }
}
