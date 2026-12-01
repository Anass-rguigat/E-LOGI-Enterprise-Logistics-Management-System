package com.company.application.administration.web;

/**
 * Mass-assignment safe: profile basics only (no email/status/roles/password).
 * Job/department/organization/language are managed on the employee record.
 */
public record UpdateAdminUserRequest(
        String firstName,
        String lastName,
        String phone,
        String timezone,
        String city,
        String region,
        String postalCode,
        String country,
        String bio
) {
}
