package com.company.application.warehouse;

public record UpdateOrganisationCommand(
        String code,
        String legalName,
        String tradeName,
        String registrationNumber,
        String taxId,
        String email,
        String phone,
        String website,
        String addressLine1,
        String addressLine2,
        String city,
        String region,
        String postalCode,
        String countryCode,
        String timezone,
        String defaultCurrency,
        OrgStatus status,
        String notes
) {
}
