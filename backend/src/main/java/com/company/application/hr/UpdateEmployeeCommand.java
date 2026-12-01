package com.company.application.hr;

import java.time.LocalDate;
import java.util.UUID;

import com.company.application.warehouse.ShiftPattern;

public record UpdateEmployeeCommand(
        String employeeNumber,
        String firstName,
        String lastName,
        String maidenName,
        String email,
        String personalEmail,
        String phone,
        String mobile,
        LocalDate dateOfBirth,
        Gender gender,
        String nationalId,
        String nationality,
        String addressLine1,
        String addressLine2,
        String city,
        String region,
        String postalCode,
        String countryCode,
        LocalDate hireDate,
        LocalDate terminationDate,
        ContractType contractType,
        EmploymentStatus employmentStatus,
        UUID warehouseId,
        UUID departmentId,
        UUID positionId,
        UUID managerEmployeeId,
        ShiftPattern shiftPattern,
        String workSchedule,
        String notes
) implements EmployeeWritable {
}
