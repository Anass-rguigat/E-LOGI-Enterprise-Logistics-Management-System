package com.company.application.warehouse;

public record CreateDepartmentCommand(
        String code,
        String name,
        DepartmentStatus status,
        DepartmentFunctionType functionType,
        String floorZone,
        String costCenter,
        String managerTitle,
        Integer headcountTarget,
        String notes
) implements DepartmentWritable {
}
