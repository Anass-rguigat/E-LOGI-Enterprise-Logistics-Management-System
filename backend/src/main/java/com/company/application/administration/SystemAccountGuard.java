package com.company.application.administration;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.company.application.user.User;
import com.company.application.user.UserAccountService;

/**
 * Protects the locked platform SUPER_ADMIN (system account).
 * Identity, password, profile, and roles are env-managed and immutable via API.
 */
@Component
public class SystemAccountGuard {

    private final UserAccountService userAccountService;

    public SystemAccountGuard(UserAccountService userAccountService) {
        this.userAccountService = userAccountService;
    }

    public void assertMutable(UUID userId) {
        User user = userAccountService.getRequired(userId);
        assertMutable(user);
    }

    public void assertMutable(User user) {
        if (user != null && user.isSystemAccount()) {
            throw new SystemAccountException(
                    "This administrator account is locked and cannot be changed."
            );
        }
    }

    public boolean isSystemAccount(UUID userId) {
        return userAccountService.getRequired(userId).isSystemAccount();
    }
}
