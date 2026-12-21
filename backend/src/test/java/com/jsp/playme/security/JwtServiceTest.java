package com.jsp.playme.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;

import org.junit.jupiter.api.Test;

import com.jsp.playme.domain.Role;
import com.jsp.playme.domain.User;
import com.jsp.playme.support.TestProps;

class JwtServiceTest {

    private static final String SECRET = "unit-test-secret-unit-test-secret-1234";

    private static User user() {
        User u = new User();
        u.setId(42L);
        u.setEmail("jane@example.com");
        u.setRole(Role.ADMIN);
        return u;
    }

    private static JwtService service(String secret, Duration ttl) {
        return new JwtService(TestProps.create(secret, ttl, System.getProperty("java.io.tmpdir")));
    }

    @Test
    void roundTripsPrincipal() {
        JwtService jwt = service(SECRET, Duration.ofMinutes(5));
        String token = jwt.createAccessToken(user());
        assertThat(jwt.parse(token)).hasValueSatisfying(p -> {
            assertThat(p.id()).isEqualTo(42L);
            assertThat(p.email()).isEqualTo("jane@example.com");
            assertThat(p.role()).isEqualTo(Role.ADMIN);
        });
        assertThat(jwt.accessTtlSeconds()).isEqualTo(300);
    }

    @Test
    void rejectsTamperedToken() {
        JwtService jwt = service(SECRET, Duration.ofMinutes(5));
        String token = jwt.createAccessToken(user());
        String[] parts = token.split("\\.");
        // swap the payload for a different (unsigned) one
        String forged = parts[0] + "." + parts[1].substring(0, parts[1].length() - 2) + "xx." + parts[2];
        assertThat(jwt.parse(forged)).isEmpty();
        assertThat(jwt.parse(token + "x")).isEmpty();
    }

    @Test
    void rejectsTokenSignedWithAnotherSecret() {
        String token = service("another-secret-another-secret-another-1", Duration.ofMinutes(5))
                .createAccessToken(user());
        assertThat(service(SECRET, Duration.ofMinutes(5)).parse(token)).isEmpty();
    }

    @Test
    void rejectsExpiredToken() {
        JwtService jwt = service(SECRET, Duration.ofSeconds(-30));
        assertThat(jwt.parse(jwt.createAccessToken(user()))).isEmpty();
    }

    @Test
    void rejectsGarbage() {
        JwtService jwt = service(SECRET, Duration.ofMinutes(5));
        assertThat(jwt.parse("")).isEmpty();
        assertThat(jwt.parse("not-a-jwt")).isEmpty();
        assertThat(jwt.parse("a.b.c")).isEmpty();
    }

    @Test
    void refusesToStartWithWeakOrMissingSecret() {
        assertThatThrownBy(() -> service("too-short", Duration.ofMinutes(5)))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("PLAYME_JWT_SECRET");
        assertThatThrownBy(() -> service(null, Duration.ofMinutes(5))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service("", Duration.ofMinutes(5))).isInstanceOf(IllegalStateException.class);
    }
}
