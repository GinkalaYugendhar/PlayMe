package com.jsp.playme.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/**
 * Default mail implementation when no SMTP server is configured (spring.mail.host unset): logs the message.
 * This lets the password-reset flow be exercised locally without a mail server.
 */
@Service
@ConditionalOnProperty(name = "spring.mail.host", havingValue = "__unset__", matchIfMissing = true)
public class LoggingMailService implements MailService {

    private static final Logger log = LoggerFactory.getLogger(LoggingMailService.class);

    @Override
    public void sendPasswordReset(String toEmail, String name, String resetLink) {
        log.info("[mail disabled] Password reset for {} <{}>: {}", name, toEmail, resetLink);
    }
}
