package com.jsp.playme.dto;

/** Shared validation rules (also enforced client-side in the web app). */
public final class ValidationPatterns {

    private ValidationPatterns() {
    }

    /** 7-15 digits with an optional leading plus. */
    public static final String MOBILE = "^\\+?[0-9]{7,15}$";
    public static final String MOBILE_MESSAGE = "Enter a valid mobile number (7-15 digits, optional + prefix).";

    /** 8-64 characters, at least one letter and one digit or special character. */
    public static final String PASSWORD = "^(?=.*[A-Za-z])(?=.*[0-9#?!&@$%^*_\\-]).{8,64}$";
    public static final String PASSWORD_MESSAGE =
            "Use 8-64 characters with at least one letter and one number or special character.";
}
