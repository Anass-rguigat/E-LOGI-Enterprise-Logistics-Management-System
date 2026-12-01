package com.company.application.warehouse.web;

import jakarta.validation.constraints.Size;

import com.company.application.warehouse.OrgStatus;

public record UpdateOrganisationRequest(
        @Size(max = 32) String code,
        @Size(max = 200) String legalName,
        @Size(max = 200) String tradeName,
        @Size(max = 64) String registrationNumber,
        @Size(max = 64) String taxId,
        @Size(max = 320) String email,
        @Size(max = 40) String phone,
        @Size(max = 512) String website,
        @Size(max = 200) String addressLine1,
        @Size(max = 200) String addressLine2,
        @Size(max = 100) String city,
        @Size(max = 100) String region,
        @Size(max = 32) String postalCode,
        @Size(max = 2) String countryCode,
        @Size(max = 64) String timezone,
        @Size(max = 3) String defaultCurrency,
        OrgStatus status,
        String notes
) {
}
