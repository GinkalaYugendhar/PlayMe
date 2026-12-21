package com.jsp.playme.dto;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ValidationPatternsTest {

    private static final Pattern PASSWORD = Pattern.compile(ValidationPatterns.PASSWORD);
    private static final Pattern MOBILE = Pattern.compile(ValidationPatterns.MOBILE);

    @ParameterizedTest
    @ValueSource(strings = { "Secret123", "abcdefg#", "Passw0rd!", "a1b2c3d4", "correct-horse-battery-staple-9" })
    void acceptsReasonablePasswords(String password) {
        assertThat(PASSWORD.matcher(password).matches()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = { "short1", "alllettersonly", "12345678", "        ", "" })
    void rejectsWeakPasswords(String password) {
        assertThat(PASSWORD.matcher(password).matches()).isFalse();
    }

    @Test
    void rejectsOverlongPassword() {
        assertThat(PASSWORD.matcher("a1".repeat(33)).matches()).isFalse(); // 66 chars
    }

    @ParameterizedTest
    @ValueSource(strings = { "9876543210", "+919876543210", "1234567" })
    void acceptsMobiles(String mobile) {
        assertThat(MOBILE.matcher(mobile).matches()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = { "12345", "abcdefghij", "98765 43210", "+", "1234567890123456" })
    void rejectsBadMobiles(String mobile) {
        assertThat(MOBILE.matcher(mobile).matches()).isFalse();
    }
}
