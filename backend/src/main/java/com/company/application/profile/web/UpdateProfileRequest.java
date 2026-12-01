package com.company.application.profile.web;

/**
 * Mass-assignment safe profile fields only.
 * Job title, department, organization, and language live on the employee record.
 */
public record UpdateProfileRequest(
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
