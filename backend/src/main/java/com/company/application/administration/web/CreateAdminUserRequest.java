package com.company.application.administration.web;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * Mass-assignment safe: no password, status, or security fields.
 * Invitation is always sent; optional roleCodes assigned after create.
 * Optional employeeId links the new user 1:1 to an unlinked employee.
 * Job/department/organization/language live on the employee record, not the user.
 */
public record CreateAdminUserRequest(
        @NotBlank @Email String email,
        @NotBlank String firstName,
        @NotBlank String lastName,
        String phone,
        String timezone,
        String city,
        String region,
        String postalCode,
        String country,
        String bio,
        List<String> roleCodes,
        UUID employeeId
) {
}
