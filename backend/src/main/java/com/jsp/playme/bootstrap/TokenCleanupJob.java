package com.jsp.playme.bootstrap;

import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.repository.PasswordResetTokenRepository;
import com.jsp.playme.repository.RefreshTokenRepository;

/** Removes expired refresh and password-reset tokens once a day. */
@Component
public class TokenCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(TokenCleanupJob.class);

    private final RefreshTokenRepository refreshTokens;
    private final PasswordResetTokenRepository resetTokens;

    public TokenCleanupJob(RefreshTokenRepository refreshTokens, PasswordResetTokenRepository resetTokens) {
        this.refreshTokens = refreshTokens;
        this.resetTokens = resetTokens;
    }

    @Scheduled(cron = "0 30 3 * * *")
    @Transactional
    public void purgeExpired() {
        Instant cutoff = Instant.now().minus(Duration.ofDays(1));
        refreshTokens.deleteByExpiresAtBefore(cutoff);
        resetTokens.deleteByExpiresAtBefore(cutoff);
        log.debug("Purged tokens expired before {}", cutoff);
    }
}
