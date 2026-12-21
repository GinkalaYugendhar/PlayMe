package com.jsp.playme.config;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Strongly typed application settings (prefix {@code playme}). */
@ConfigurationProperties(prefix = "playme")
public record PlaymeProperties(
        @DefaultValue Jwt jwt,
        @DefaultValue Storage storage,
        @DefaultValue Admin admin,
        @DefaultValue Cors cors,
        @DefaultValue Mail mail,
        @DefaultValue RateLimit rateLimit,
        @DefaultValue("false") boolean seedDemo) {

    public record Jwt(
            String secret,
            @DefaultValue("1h") Duration accessTtl,
            @DefaultValue("30d") Duration refreshTtl,
            @DefaultValue("playme") String issuer) {
    }

    public record Storage(
            @DefaultValue("./data/media") String root,
            @DefaultValue("52428800") long maxAudioBytes,
            @DefaultValue("5242880") long maxImageBytes) {
    }

    public record Admin(String email, String password, @DefaultValue("PlayMe Admin") String name) {
    }

    public record Cors(List<String> allowedOrigins) {
        public Cors {
            allowedOrigins = allowedOrigins == null ? List.of() : allowedOrigins;
        }
    }

    public record Mail(
            @DefaultValue("PlayMe <no-reply@playme.local>") String from,
            @DefaultValue("http://localhost:8080") String publicBaseUrl) {
    }

    public record RateLimit(@DefaultValue("30") int authPerMinute) {
    }
}
