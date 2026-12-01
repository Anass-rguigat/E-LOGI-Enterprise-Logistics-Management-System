package com.company.application.attendance.web;

import java.time.Instant;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;

public record RequestCorrectionRequest(
        UUID attendanceId,
        Instant requestedCheckInAt,
        Instant requestedCheckOutAt,
        @NotBlank String reason
) {
}
