package com.company.application.product;

import java.math.BigDecimal;
import java.util.UUID;

public final class ProductCommands {

    private ProductCommands() {
    }

    public record UpsertCategoryCommand(
            String code,
            String name,
            String description,
            Boolean active
    ) {
    }

    public record UpsertUnitCommand(
            String code,
            String name,
            String description,
            Boolean active
    ) {
    }

    public record UpsertUnitConversionCommand(
            UUID fromUomId,
            UUID toUomId,
            BigDecimal factor,
            String description,
            Boolean active
    ) {
    }

    public record UpsertProductCommand(
            String sku,
            String name,
            String description,
            UUID categoryId,
            UUID unitOfMeasureId,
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
            String notes
    ) {
    }
}
