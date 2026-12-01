package com.company.application.warehouse;

interface DepartmentWritable {
    DepartmentStatus status();

    DepartmentFunctionType functionType();

    String floorZone();

    String costCenter();

    String managerTitle();

    Integer headcountTarget();

    String notes();
}
