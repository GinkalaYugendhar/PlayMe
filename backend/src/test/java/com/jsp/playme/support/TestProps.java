package com.jsp.playme.support;

import java.time.Duration;
import java.util.List;

import com.jsp.playme.config.PlaymeProperties;

/** Builds {@link PlaymeProperties} for unit tests that run without a Spring context. */
public final class TestProps {

    private TestProps() {
    }

    public static PlaymeProperties create(String secret, Duration accessTtl, String storageRoot) {
        return new PlaymeProperties(
                new PlaymeProperties.Jwt(secret, accessTtl, Duration.ofDays(30), "playme"),
                new PlaymeProperties.Storage(storageRoot, 5_000_000L, 1_000_000L),
                new PlaymeProperties.Admin(null, null, "Admin"),
                new PlaymeProperties.Cors(List.of()),
                new PlaymeProperties.Mail("PlayMe <no-reply@playme.local>", "http://localhost:8080"),
                new PlaymeProperties.RateLimit(30),
                false);
    }
}
