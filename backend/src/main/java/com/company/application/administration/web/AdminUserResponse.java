package com.company.application.administration.web;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.company.application.profile.UserProfile;
import com.company.application.user.User;
import com.company.application.user.UserStatus;

/**
 * Safe admin DTO — never exposes password hash, tokens, or secrets.
 */
public record AdminUserResponse(
        UUID id,
        String email,
        String firstName,
        String lastName,
        String phone,
        String timezone,
        String city,
        String region,
        String postalCode,
        String country,
        String bio,
        UserStatus status,
        boolean emailVerified,
        String pendingEmail,
        boolean mustChangePassword,
        boolean systemAccount,
        long tokenVersion,
        long authzVersion,
        UUID employeeId,
        List<String> roles,
        List<String> permissions,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt
) {
    public static AdminUserResponse from(User user, List<String> roles, List<String> permissions) {
        return from(user, roles, permissions, null);
    }

    public static AdminUserResponse from(
            User user,
            List<String> roles,
            List<String> permissions,
            UUID employeeId
    ) {
        UserProfile profile = user.getProfile();
        return new AdminUserResponse(
                user.getId(),
                user.getEmail(),
                profile != null ? profile.getFirstName() : null,
                profile != null ? profile.getLastName() : null,
                profile != null ? profile.getPhone() : null,
                profile != null ? profile.getTimezone() : null,
                profile != null ? profile.getCity() : null,
                profile != null ? profile.getRegion() : null,
                profile != null ? profile.getPostalCode() : null,
                profile != null ? profile.getCountry() : null,
                profile != null ? profile.getBio() : null,
                user.getStatus(),
                user.isEmailVerified(),
                user.getPendingEmail(),
                user.isMustChangePassword(),
                user.isSystemAccount(),
                user.getTokenVersion(),
                user.getAuthzVersion(),
                employeeId,
                roles,
                permissions,
                user.getCreatedAt(),
                user.getUpdatedAt(),
                user.getDeletedAt()
        );
    }
}
