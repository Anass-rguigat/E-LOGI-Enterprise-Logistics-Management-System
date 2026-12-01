package com.company.application.attendance.web;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotEmpty;

public record ValidateBulkRequest(
        @NotEmpty List<UUID> ids
) {
}
