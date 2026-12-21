package com.jsp.playme.bootstrap;

import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.config.PlaymeProperties;
import com.jsp.playme.domain.Gender;
import com.jsp.playme.domain.Role;
import com.jsp.playme.domain.User;
import com.jsp.playme.repository.UserRepository;

/**
 * Creates the first administrator from configuration (PLAYME_ADMIN_EMAIL / PLAYME_ADMIN_PASSWORD).
 * There is deliberately no public "admin sign-up" endpoint.
 */
@Component
@Order(1)
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final PlaymeProperties props;

    public AdminBootstrap(UserRepository users, PasswordEncoder encoder, PlaymeProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String email = props.admin().email();
        String password = props.admin().password();
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            log.info("No admin configured (PLAYME_ADMIN_EMAIL / PLAYME_ADMIN_PASSWORD); skipping admin bootstrap.");
            return;
        }
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(normalized)) {
            return;
        }
        User admin = new User();
        admin.setName(props.admin().name());
        admin.setEmail(normalized);
        admin.setGender(Gender.PREFER_NOT_TO_SAY);
        admin.setPasswordHash(encoder.encode(password));
        admin.setRole(Role.ADMIN);
        admin.setEnabled(true);
        users.save(admin);
        log.warn("Created administrator account {}. Change this password after the first sign-in.", normalized);
    }
}
