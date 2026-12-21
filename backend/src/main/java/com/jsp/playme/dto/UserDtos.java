package com.jsp.playme.dto;

import java.time.Instant;

import com.jsp.playme.domain.Gender;
import com.jsp.playme.domain.Role;
import com.jsp.playme.domain.User;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class UserDtos {

    private UserDtos() {
    }

    /** Public view of a user. The password hash is never exposed. */
    public record UserDto(Long id, String name, String email, String mobile, Gender gender, Role role,
            boolean marketingOptIn, boolean enabled, Instant createdAt) {

        public static UserDto from(User u) {
            return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getMobile(), u.getGender(), u.getRole(),
                    u.isMarketingOptIn(), u.isEnabled(), u.getCreatedAt());
        }
    }

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 100) String name,
            @Pattern(regexp = ValidationPatterns.MOBILE, message = ValidationPatterns.MOBILE_MESSAGE) String mobile,
            @NotNull Gender gender,
            boolean marketingOptIn) {
    }

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Pattern(regexp = ValidationPatterns.PASSWORD, message = ValidationPatterns.PASSWORD_MESSAGE) String newPassword) {
    }

    public record DeleteAccountRequest(@NotBlank String password) {
    }

    public record SetEnabledRequest(boolean enabled) {
    }
}
