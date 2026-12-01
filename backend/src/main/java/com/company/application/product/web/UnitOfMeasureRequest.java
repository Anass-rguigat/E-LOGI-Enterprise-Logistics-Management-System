package com.company.application.product.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UnitOfMeasureRequest(
        @Size(max = 32) String code,
        @NotBlank @Size(max = 120) String name,
        String description,
        Boolean active
) {
}
