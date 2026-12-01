package com.company.application.hr.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record DocumentTypeRequest(
        @NotBlank @Size(max = 64) String code,
        @NotBlank @Size(max = 200) String name,
        String description,
        Boolean required,
        @Positive Long maxSizeBytes,
        @Size(max = 512) String allowedContentTypes,
        Boolean active
) {
}
