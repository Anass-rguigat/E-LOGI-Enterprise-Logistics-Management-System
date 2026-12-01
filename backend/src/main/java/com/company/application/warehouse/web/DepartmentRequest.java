package com.company.application.warehouse.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.company.application.warehouse.DepartmentFunctionType;
import com.company.application.warehouse.DepartmentStatus;

public record DepartmentRequest(
        @NotBlank @Size(max = 32) String code,
        @NotBlank @Size(max = 200) String name,
        DepartmentStatus status,
        DepartmentFunctionType functionType,
        @Size(max = 64) String floorZone,
        @Size(max = 64) String costCenter,
        @Size(max = 120) String managerTitle,
        Integer headcountTarget,
        String notes
) {
}
