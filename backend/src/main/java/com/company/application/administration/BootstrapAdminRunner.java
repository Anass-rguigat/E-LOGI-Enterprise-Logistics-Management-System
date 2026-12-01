package com.company.application.administration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.authorization.RoleAssignmentService;
import com.company.application.common.util.EmailNormalizer;
import com.company.application.password.PasswordPolicy;
import com.company.application.profile.UserProfile;
import com.company.application.user.CreateUserCommand;
import com.company.application.user.User;
import com.company.application.user.UserAccountService;
import com.company.application.user.UserRepository;
import com.company.application.user.UserStatus;

/**
 * Creates / syncs the locked platform SUPER_ADMIN from env credentials.
 * No public HTTP endpoint. Password and identity stay env-managed.
 */
@Component
@Order(100)
public class BootstrapAdminRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);

    /** Stable advisory lock key for bootstrap (arbitrary constant). */
    private static final long BOOTSTRAP_LOCK_KEY = 4_702_711L;

    private final BootstrapProperties properties;
    private final JdbcTemplate jdbcTemplate;
    private final RoleAssignmentService roleAssignmentService;
    private final UserAccountService userAccountService;
    private final UserRepository userRepository;
    private final PasswordPolicy passwordPolicy;
    private final PasswordEncoder passwordEncoder;

    public BootstrapAdminRunner(
            BootstrapProperties properties,
            JdbcTemplate jdbcTemplate,
            RoleAssignmentService roleAssignmentService,
            UserAccountService userAccountService,
            UserRepository userRepository,
            PasswordPolicy passwordPolicy,
            PasswordEncoder passwordEncoder
    ) {
        this.properties = properties;
        this.jdbcTemplate = jdbcTemplate;
        this.roleAssignmentService = roleAssignmentService;
        this.userAccountService = userAccountService;
        this.userRepository = userRepository;
        this.passwordPolicy = passwordPolicy;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.isEnabled()) {
            return;
        }

        String email = properties.getEmail() == null ? "" : properties.getEmail().trim();
        String password = properties.getPassword() == null ? "" : properties.getPassword();
        if (email.isBlank() || password.isBlank()) {
            throw new IllegalStateException(
                    "app.bootstrap.enabled=true requires BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD"
            );
        }
        passwordPolicy.validate(password);

        jdbcTemplate.queryForList("SELECT pg_advisory_xact_lock(?)", BOOTSTRAP_LOCK_KEY);

        String normalized = EmailNormalizer.normalize(email);
        User existing = userRepository.findByEmailNormalized(normalized).orElse(null);
        if (existing != null) {
            syncLockedAdmin(existing, password);
            log.info("System SUPER_ADMIN synced userId={}", existing.getId());
            return;
        }

        User system = userRepository.findBySystemAccountTrue().orElse(null);
        if (system != null) {
            // Email in env is source of truth for the locked account identity.
            system.setEmail(email);
            system.setEmailNormalized(normalized);
            syncLockedAdmin(system, password);
            log.info("System SUPER_ADMIN email/password synced userId={}", system.getId());
            return;
        }

        User user = userAccountService.createPendingUser(new CreateUserCommand(
                email,
                properties.getFirstName(),
                properties.getLastName(),
                null,
                null,
                null
        ));
        userAccountService.setPassword(user.getId(), password);
        userAccountService.activate(user.getId());

        User activated = userAccountService.getRequired(user.getId());
        activated.setEmailVerified(true);
        activated.setMustChangePassword(false);
        activated.setSystemAccount(true);
        activated.setStatus(UserStatus.ACTIVE);

        roleAssignmentService.assignSuperAdmin(user.getId());
        log.info("System SUPER_ADMIN created userId={}", user.getId());
    }

    private void syncLockedAdmin(User user, String password) {
        user.setSystemAccount(true);
        user.setEmailVerified(true);
        user.setMustChangePassword(false);
        user.setDeletedAt(null);
        if (user.getStatus() != UserStatus.ACTIVE) {
            user.setStatus(UserStatus.ACTIVE);
        }

        UserProfile profile = user.getProfile();
        if (profile != null) {
            if (properties.getFirstName() != null && !properties.getFirstName().isBlank()) {
                profile.setFirstName(properties.getFirstName().trim());
            }
            if (properties.getLastName() != null && !properties.getLastName().isBlank()) {
                profile.setLastName(properties.getLastName().trim());
            }
        }

        if (user.getPasswordHash() == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            user.setPasswordHash(passwordEncoder.encode(password));
            user.incrementTokenVersion();
        }

        roleAssignmentService.assignSuperAdmin(user.getId());
    }
}
