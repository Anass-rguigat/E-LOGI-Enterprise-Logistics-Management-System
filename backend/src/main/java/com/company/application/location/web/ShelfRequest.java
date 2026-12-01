package com.company.application.location.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShelfRequest(
        @Size(max = 32) String code,
        @NotBlank @Size(max = 200) String name,
        Integer levelNo,
        Boolean active,
        String notes
) {
}
