package com.jsp.playme.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import com.jsp.playme.config.PlaymeProperties;

/** Sends real email when spring.mail.host is configured. */
@Service
@ConditionalOnProperty(name = "spring.mail.host")
public class SmtpMailService implements MailService {

    private static final Logger log = LoggerFactory.getLogger(SmtpMailService.class);

    private final JavaMailSender sender;
    private final PlaymeProperties props;

    public SmtpMailService(JavaMailSender sender, PlaymeProperties props) {
        this.sender = sender;
        this.props = props;
    }

    @Override
    public void sendPasswordReset(String toEmail, String name, String resetLink) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(props.mail().from());
        message.setTo(toEmail);
        message.setSubject("Reset your PlayMe password");
        message.setText("Hi " + name + ",\n\n"
                + "We received a request to reset your PlayMe password. Open this link within 30 minutes:\n\n"
                + resetLink + "\n\n"
                + "If you didn't ask for this, you can ignore this email. Your password won't change.\n\n"
                + "The PlayMe team");
        try {
            sender.send(message);
        } catch (MailException e) {
            // Never reveal to the caller whether the address exists or the mail failed.
            log.error("Could not send password reset email to {}: {}", toEmail, e.getMessage());
        }
    }
}
