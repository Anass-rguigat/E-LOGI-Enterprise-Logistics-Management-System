package com.company.application.product.web;

import java.util.HashMap;
import java.util.List;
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
import com.company.application.product.Product;
import com.company.application.product.ProductCategory;
import com.company.application.product.ProductCategoryRepository;
import com.company.application.product.ProductCommands.UpsertProductCommand;
import com.company.application.product.ProductService;
import com.company.application.product.ProductStatus;
import com.company.application.product.UnitOfMeasure;
import com.company.application.product.UnitOfMeasureRepository;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {

    private final ProductService productService;
    private final ProductCategoryRepository categoryRepository;
    private final UnitOfMeasureRepository unitOfMeasureRepository;

    public ProductController(
            ProductService productService,
            ProductCategoryRepository categoryRepository,
            UnitOfMeasureRepository unitOfMeasureRepository
    ) {
        this.productService = productService;
        this.categoryRepository = categoryRepository;
        this.unitOfMeasureRepository = unitOfMeasureRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public Page<ProductResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ProductStatus status,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) UUID unitOfMeasureId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<Product> page = productService.search(q, status, categoryId, unitOfMeasureId, pageable);
        Map<UUID, ProductCategory> categories = loadCategories(page.getContent());
        Map<UUID, UnitOfMeasure> units = loadUnits(page.getContent());
        return page.map(p -> ProductResponse.from(
                p,
                p.getCategoryId() == null ? null : categories.get(p.getCategoryId()),
                units.get(p.getUnitOfMeasureId())
        ));
    }

    @GetMapping("/by-barcode/{code}")
    @PreAuthorize(
            "hasAuthority('" + Permissions.PRODUCT_READ + "') or hasAuthority('"
                    + Permissions.RECEPTION_CREATE + "') or hasAuthority('"
                    + Permissions.RECEPTION_READ + "')"
    )
    @Transactional(readOnly = true)
    public ProductResponse byBarcode(@PathVariable String code) {
        Product product = productService.findByScanCode(code);
        ProductCategory category = product.getCategoryId() == null
                ? null
                : categoryRepository.findById(product.getCategoryId()).orElse(null);
        UnitOfMeasure uom = unitOfMeasureRepository.findById(product.getUnitOfMeasureId()).orElse(null);
        return ProductResponse.from(product, category, uom);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public ProductResponse get(@PathVariable UUID id) {
        Product product = productService.get(id);
        ProductCategory category = product.getCategoryId() == null
                ? null
                : categoryRepository.findById(product.getCategoryId()).orElse(null);
        UnitOfMeasure uom = unitOfMeasureRepository.findById(product.getUnitOfMeasureId()).orElse(null);
        return ProductResponse.from(product, category, uom);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CREATE + "')")
    public ProductResponse create(@Valid @RequestBody ProductRequest request) {
        Product product = productService.create(toCommand(request));
        return get(product.getId());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_UPDATE + "')")
    public ProductResponse update(@PathVariable UUID id, @Valid @RequestBody ProductRequest request) {
        productService.update(id, toCommand(request));
        return get(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_DELETE + "')")
    public void delete(@PathVariable UUID id) {
        productService.softDelete(id);
    }

    private static UpsertProductCommand toCommand(ProductRequest r) {
        return new UpsertProductCommand(
                r.sku(),
                r.name(),
                r.description(),
                r.categoryId(),
                r.unitOfMeasureId(),
                r.barcode(),
                r.internalRef(),
                r.qrPayload(),
                r.standardCost(),
                r.currency(),
                r.status(),
                r.minStock(),
                r.maxStock(),
                r.trackingMode(),
                r.shelfLifeDays(),
                r.weightKg(),
                r.lengthCm(),
                r.widthCm(),
                r.heightCm(),
                r.storageRequirements(),
                r.notes()
        );
    }

    private Map<UUID, ProductCategory> loadCategories(List<Product> products) {
        Set<UUID> ids = products.stream()
                .map(Product::getCategoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, ProductCategory> map = new HashMap<>();
        if (!ids.isEmpty()) {
            for (ProductCategory c : categoryRepository.findAllById(ids)) {
                map.put(c.getId(), c);
            }
        }
        return map;
    }

    private Map<UUID, UnitOfMeasure> loadUnits(List<Product> products) {
        Set<UUID> ids = products.stream()
                .map(Product::getUnitOfMeasureId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, UnitOfMeasure> map = new HashMap<>();
        if (!ids.isEmpty()) {
            for (UnitOfMeasure u : unitOfMeasureRepository.findAllById(ids)) {
                map.put(u.getId(), u);
            }
        }
        return map;
    }
}
