package com.company.application.hr.web;

import java.time.LocalDate;
import java.util.UUID;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import com.company.application.hr.ContractType;
import com.company.application.hr.EmploymentStatus;
import com.company.application.hr.Gender;
import com.company.application.warehouse.ShiftPattern;

public record EmployeeRequest(
        @Size(max = 32) String employeeNumber,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @Size(max = 100) String maidenName,
        @NotBlank @Email @Size(max = 320) String email,
        @Email @Size(max = 320) String personalEmail,
        @Size(max = 40) String phone,
        @Size(max = 40) String mobile,
        LocalDate dateOfBirth,
        Gender gender,
        @Size(max = 64) String nationalId,
        @Size(max = 64) String nationality,
        @Size(max = 200) String addressLine1,
        @Size(max = 200) String addressLine2,
        @Size(max = 100) String city,
        @Size(max = 100) String region,
        @Size(max = 32) String postalCode,
        @Size(max = 2) String countryCode,
        ContractType contractType,
        EmploymentStatus employmentStatus,
        @NotNull UUID warehouseId,
        @NotNull UUID departmentId,
        @NotNull UUID positionId,
        UUID managerEmployeeId,
        ShiftPattern shiftPattern,
        String notes
) {
}
