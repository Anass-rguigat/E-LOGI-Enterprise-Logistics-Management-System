package com.company.application.profile.web;

import java.util.UUID;

import com.company.application.profile.UserProfile;

public record ProfileResponse(
        UUID userId,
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
    public static ProfileResponse from(UserProfile profile) {
        return new ProfileResponse(
                profile.getUserId(),
                profile.getFirstName(),
                profile.getLastName(),
                profile.getPhone(),
                profile.getTimezone(),
                profile.getCity(),
                profile.getRegion(),
                profile.getPostalCode(),
                profile.getCountry(),
                profile.getBio()
        );
    }
}
