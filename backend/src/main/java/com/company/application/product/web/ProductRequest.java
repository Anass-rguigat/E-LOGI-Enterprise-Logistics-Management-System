package com.company.application.product.web;

import java.math.BigDecimal;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import com.company.application.product.ProductStatus;
import com.company.application.product.ProductTrackingMode;

public record ProductRequest(
        @Size(max = 64) String sku,
        @NotBlank @Size(max = 200) String name,
        String description,
        UUID categoryId,
        @NotNull UUID unitOfMeasureId,
        @Size(max = 128) String barcode,
        @Size(max = 64) String internalRef,
        @Size(max = 512) String qrPayload,
        BigDecimal standardCost,
        @Size(max = 3) String currency,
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
