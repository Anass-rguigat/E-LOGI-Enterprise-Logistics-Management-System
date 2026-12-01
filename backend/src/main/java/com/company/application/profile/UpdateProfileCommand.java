package com.company.application.profile;

public record UpdateProfileCommand(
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
