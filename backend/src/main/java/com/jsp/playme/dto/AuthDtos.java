package com.jsp.playme.dto;

import com.jsp.playme.domain.Gender;
import com.jsp.playme.dto.UserDtos.UserDto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 190) String email,
            @Pattern(regexp = ValidationPatterns.MOBILE, message = ValidationPatterns.MOBILE_MESSAGE) String mobile,
            @NotNull Gender gender,
            @NotBlank @Pattern(regexp = ValidationPatterns.PASSWORD, message = ValidationPatterns.PASSWORD_MESSAGE) String password,
            boolean marketingOptIn) {
    }

    /** {@code identifier} is an email address or a mobile number. */
    public record LoginRequest(@NotBlank String identifier, @NotBlank String password) {
    }

    public record RefreshRequest(@NotBlank String refreshToken) {
    }

    public record ForgotPasswordRequest(@NotBlank @Email String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank String token,
            @NotBlank @Pattern(regexp = ValidationPatterns.PASSWORD, message = ValidationPatterns.PASSWORD_MESSAGE) String newPassword) {
    }

    /** {@code expiresIn} is the access token lifetime in seconds. */
    public record AuthResponse(String accessToken, String refreshToken, long expiresIn, UserDto user) {
    }

    public record Availability(boolean emailTaken, boolean mobileTaken) {
    }

    public record MessageResponse(String message) {
    }
}
