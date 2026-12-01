package com.company.application.product.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProductCategoryRequest(
        @Size(max = 64) String code,
        @NotBlank @Size(max = 200) String name,
        String description,
        Boolean active
) {
}
