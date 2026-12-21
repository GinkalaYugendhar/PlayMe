package com.jsp.playme.mail;

public interface MailService {

    void sendPasswordReset(String toEmail, String name, String resetLink);
}
