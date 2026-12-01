package com.company.application.warehouse.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.warehouse.OrgStatus;
import com.company.application.warehouse.Organisation;

public record OrganisationResponse(
        UUID id,
        String code,
        String legalName,
        String tradeName,
        String logoUrl,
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
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static OrganisationResponse from(Organisation o) {
        return new OrganisationResponse(
                o.getId(),
                o.getCode(),
                o.getLegalName(),
                o.getTradeName(),
                o.getLogoUrl(),
                o.getRegistrationNumber(),
                o.getTaxId(),
                o.getEmail(),
                o.getPhone(),
                o.getWebsite(),
                o.getAddressLine1(),
                o.getAddressLine2(),
                o.getCity(),
                o.getRegion(),
                o.getPostalCode(),
                o.getCountryCode(),
                o.getTimezone(),
                o.getDefaultCurrency(),
                o.getStatus(),
                o.getNotes(),
                o.getCreatedAt(),
                o.getUpdatedAt()
        );
    }
}
