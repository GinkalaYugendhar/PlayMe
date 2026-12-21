package com.jsp.playme.service;

import java.util.Locale;

/** Input normalisation shared by services. */
final class Normalizer {

    private Normalizer() {
    }

    static String email(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    /** Removes spaces, dashes and brackets; blank becomes null. */
    static String mobile(String mobile) {
        if (mobile == null) {
            return null;
        }
        String cleaned = mobile.replaceAll("[\\s\\-()]", "");
        return cleaned.isEmpty() ? null : cleaned;
    }

    static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
