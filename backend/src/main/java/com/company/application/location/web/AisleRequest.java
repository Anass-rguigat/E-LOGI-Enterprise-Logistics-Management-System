package com.company.application.location.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AisleRequest(
        @Size(max = 32) String code,
        @NotBlank @Size(max = 200) String name,
        Boolean active,
        String notes
) {
}
