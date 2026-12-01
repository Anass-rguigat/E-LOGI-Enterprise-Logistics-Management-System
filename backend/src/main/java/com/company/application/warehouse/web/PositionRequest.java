package com.company.application.warehouse.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.company.application.warehouse.JobFamily;
import com.company.application.warehouse.PositionStatus;
import com.company.application.warehouse.SeniorityLevel;
import com.company.application.warehouse.ShiftPattern;

public record PositionRequest(
        @NotBlank @Size(max = 32) String code,
        @NotBlank @Size(max = 200) String name,
        PositionStatus status,
        JobFamily jobFamily,
        SeniorityLevel seniorityLevel,
        Boolean supervisory,
        Boolean requiresForkliftCertification,
        Boolean requiresHazmatTraining,
        Integer headcountPlanned,
        ShiftPattern shiftPattern,
        String description
) {
}
