package com.company.application.product.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.product.ProductCategory;

public record ProductCategoryResponse(
        UUID id,
        String code,
        String name,
        String description,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProductCategoryResponse from(ProductCategory c) {
        return new ProductCategoryResponse(
                c.getId(), c.getCode(), c.getName(), c.getDescription(), c.isActive(),
                c.getCreatedAt(), c.getUpdatedAt()
        );
    }
}
