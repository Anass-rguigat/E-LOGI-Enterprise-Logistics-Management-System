package com.company.application.product;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.product.ProductCommands.UpsertProductCommand;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductCategoryService categoryService;
    private final UnitOfMeasureService unitOfMeasureService;

    public ProductService(
            ProductRepository productRepository,
            ProductCategoryService categoryService,
            UnitOfMeasureService unitOfMeasureService
    ) {
        this.productRepository = productRepository;
        this.categoryService = categoryService;
        this.unitOfMeasureService = unitOfMeasureService;
    }

    @Transactional(readOnly = true)
    public Page<Product> search(
            String q,
            ProductStatus status,
            UUID categoryId,
            UUID unitOfMeasureId,
            Pageable pageable
    ) {
        return productRepository.search(normalizeQ(q), status, categoryId, unitOfMeasureId, pageable);
    }

    @Transactional(readOnly = true)
    public Product get(UUID id) {
        return productRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
    }

    @Transactional(readOnly = true)
    public Product findByScanCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Scan code is required");
        }
        return productRepository.findByScanCode(code.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found for scan code"));
    }

    @Transactional
    public Product create(UpsertProductCommand command) {
        if (command.unitOfMeasureId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "unitOfMeasureId is required");
        }
        UnitOfMeasure uom = unitOfMeasureService.get(command.unitOfMeasureId());
        if (!uom.isActive()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Unit of measure is inactive");
        }

        UUID categoryId = null;
        if (command.categoryId() != null) {
            ProductCategory category = categoryService.get(command.categoryId());
            if (!category.isActive()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Category is inactive");
            }
            categoryId = category.getId();
        }

        String sku = nextSku();
        String barcode = nextBarcode();

        validateStockBounds(command.minStock(), command.maxStock());
        validateNonNegative(command.minStock(), "minStock");
        validateNonNegative(command.maxStock(), "maxStock");
        validateNonNegative(command.weightKg(), "weightKg");
        validateNonNegative(command.lengthCm(), "lengthCm");
        validateNonNegative(command.widthCm(), "widthCm");
        validateNonNegative(command.heightCm(), "heightCm");

        Product product = new Product();
        product.setSku(sku);
        product.setName(requireName(command.name()));
        product.setDescription(blankToEmpty(command.description()));
        product.setCategoryId(categoryId);
        product.setUnitOfMeasureId(uom.getId());
        product.setBarcode(barcode);
        product.setInternalRef(blankToNull(command.internalRef()));
        product.setQrPayload(resolveQr(command.qrPayload(), barcode, sku));
        if (command.standardCost() != null) {
            validateNonNegative(command.standardCost(), "standardCost");
            product.setStandardCost(command.standardCost());
        }
        product.setCurrency(command.currency());
        product.setStatus(command.status() == null ? ProductStatus.ACTIVE : command.status());
        product.setMinStock(command.minStock());
        product.setMaxStock(command.maxStock());
        product.setTrackingMode(
                command.trackingMode() == null ? ProductTrackingMode.NONE : command.trackingMode());
        if (command.shelfLifeDays() != null && command.shelfLifeDays() <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "shelfLifeDays must be > 0");
        }
        product.setShelfLifeDays(command.shelfLifeDays());
        product.setWeightKg(command.weightKg());
        product.setLengthCm(command.lengthCm());
        product.setWidthCm(command.widthCm());
        product.setHeightCm(command.heightCm());
        product.setStorageRequirements(blankToEmpty(command.storageRequirements()));
        product.setNotes(blankToEmpty(command.notes()));
        return productRepository.save(product);
    }

    @Transactional
    public Product update(UUID id, UpsertProductCommand command) {
        Product product = get(id);
        // SKU and barcode are system-generated and immutable after create.

        if (command.name() != null && !command.name().isBlank()) {
            product.setName(requireName(command.name()));
        }
        if (command.description() != null) {
            product.setDescription(blankToEmpty(command.description()));
        }
        if (command.unitOfMeasureId() != null) {
            UnitOfMeasure uom = unitOfMeasureService.get(command.unitOfMeasureId());
            if (!uom.isActive()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Unit of measure is inactive");
            }
            product.setUnitOfMeasureId(uom.getId());
        }
        // Form always sends categoryId (UUID or null) — null clears the category.
        if (command.categoryId() == null) {
            product.setCategoryId(null);
        } else {
            ProductCategory category = categoryService.get(command.categoryId());
            if (!category.isActive()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Category is inactive");
            }
            product.setCategoryId(category.getId());
        }
        if (command.status() != null) {
            product.setStatus(command.status());
        }
        // Ensure legacy products without barcode get one on edit.
        if (product.getBarcode() == null || product.getBarcode().isBlank()) {
            product.setBarcode(nextBarcode());
        }
        if (command.internalRef() != null) {
            product.setInternalRef(blankToNull(command.internalRef()));
        }
        if (command.qrPayload() != null) {
            product.setQrPayload(resolveQr(command.qrPayload(), product.getBarcode(), product.getSku()));
        }
        if (command.standardCost() != null) {
            validateNonNegative(command.standardCost(), "standardCost");
            product.setStandardCost(command.standardCost());
        }
        if (command.currency() != null) {
            product.setCurrency(command.currency());
        }
        if (product.getQrPayload() == null || product.getQrPayload().isBlank()) {
            product.setQrPayload(resolveQr(null, product.getBarcode(), product.getSku()));
        }

        BigDecimal minStock = command.minStock() != null ? command.minStock() : product.getMinStock();
        BigDecimal maxStock = command.maxStock() != null ? command.maxStock() : product.getMaxStock();
        if (command.minStock() != null || command.maxStock() != null) {
            validateStockBounds(minStock, maxStock);
        }
        if (command.minStock() != null) {
            validateNonNegative(command.minStock(), "minStock");
            product.setMinStock(command.minStock());
        }
        if (command.maxStock() != null) {
            validateNonNegative(command.maxStock(), "maxStock");
            product.setMaxStock(command.maxStock());
        }
        if (command.trackingMode() != null) {
            product.setTrackingMode(command.trackingMode());
        }
        if (command.shelfLifeDays() != null) {
            if (command.shelfLifeDays() <= 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "shelfLifeDays must be > 0");
            }
            product.setShelfLifeDays(command.shelfLifeDays());
        }
        if (command.weightKg() != null) {
            validateNonNegative(command.weightKg(), "weightKg");
            product.setWeightKg(command.weightKg());
        }
        if (command.lengthCm() != null) {
            validateNonNegative(command.lengthCm(), "lengthCm");
            product.setLengthCm(command.lengthCm());
        }
        if (command.widthCm() != null) {
            validateNonNegative(command.widthCm(), "widthCm");
            product.setWidthCm(command.widthCm());
        }
        if (command.heightCm() != null) {
            validateNonNegative(command.heightCm(), "heightCm");
            product.setHeightCm(command.heightCm());
        }
        if (command.storageRequirements() != null) {
            product.setStorageRequirements(blankToEmpty(command.storageRequirements()));
        }
        if (command.notes() != null) {
            product.setNotes(blankToEmpty(command.notes()));
        }
        return productRepository.save(product);
    }

    @Transactional
    public void softDelete(UUID id) {
        Product product = get(id);
        product.setStatus(ProductStatus.INACTIVE);
        product.setDeletedAt(Instant.now());
        productRepository.save(product);
    }

    private String nextSku() {
        long next = productRepository.findMaxSkuSequence() + 1;
        String candidate = String.format(Locale.ROOT, "PRD-%05d", next);
        while (productRepository.existsBySkuIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "PRD-%05d", next);
        }
        return candidate;
    }

    private String nextBarcode() {
        long next = productRepository.findMaxBarcodeSequence() + 1;
        String candidate = String.format(Locale.ROOT, "BC-%05d", next);
        while (productRepository.existsByBarcodeIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "BC-%05d", next);
        }
        return candidate;
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Name is required");
        }
        return name.trim();
    }

    private static void validateStockBounds(BigDecimal min, BigDecimal max) {
        if (min != null && max != null && max.compareTo(min) < 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "maxStock must be greater than or equal to minStock");
        }
    }

    private static void validateNonNegative(BigDecimal value, String field) {
        if (value != null && value.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static String resolveQr(String qrPayload, String barcode, String sku) {
        if (qrPayload != null && !qrPayload.isBlank()) {
            return qrPayload.trim();
        }
        if (barcode != null && !barcode.isBlank()) {
            return barcode.trim();
        }
        return sku == null ? "" : sku.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }
}
