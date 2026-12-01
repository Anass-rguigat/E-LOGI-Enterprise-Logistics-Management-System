package com.company.application.product.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import com.company.application.product.Product;
import com.company.application.product.ProductCategory;
import com.company.application.product.ProductStatus;
import com.company.application.product.ProductTrackingMode;
import com.company.application.product.UnitOfMeasure;

public record ProductResponse(
        UUID id,
        String sku,
        String name,
        String description,
        UUID categoryId,
        String categoryCode,
        String categoryName,
        UUID unitOfMeasureId,
        String unitOfMeasureCode,
        String unitOfMeasureName,
        String barcode,
        String internalRef,
        String qrPayload,
        BigDecimal standardCost,
        String currency,
        ProductStatus status,
        BigDecimal minStock,
        BigDecimal maxStock,
        ProductTrackingMode trackingMode,
        Integer shelfLifeDays,
        BigDecimal weightKg,
        BigDecimal lengthCm,
        BigDecimal widthCm,
        BigDecimal heightCm,
        String storageRequirements,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProductResponse from(Product p, ProductCategory category, UnitOfMeasure uom) {
        return new ProductResponse(
                p.getId(),
                p.getSku(),
                p.getName(),
                p.getDescription(),
                p.getCategoryId(),
                category != null ? category.getCode() : null,
                category != null ? category.getName() : null,
                p.getUnitOfMeasureId(),
                uom != null ? uom.getCode() : null,
                uom != null ? uom.getName() : null,
                p.getBarcode(),
                p.getInternalRef(),
                p.getQrPayload(),
                p.getStandardCost(),
                p.getCurrency(),
                p.getStatus(),
                p.getMinStock(),
                p.getMaxStock(),
                p.getTrackingMode(),
                p.getShelfLifeDays(),
                p.getWeightKg(),
                p.getLengthCm(),
                p.getWidthCm(),
                p.getHeightCm(),
                p.getStorageRequirements(),
                p.getNotes(),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }
}
