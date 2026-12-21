package com.jsp.playme.service;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.config.PlaymeProperties;
import com.jsp.playme.domain.PasswordResetToken;
import com.jsp.playme.domain.RefreshToken;
import com.jsp.playme.domain.Role;
import com.jsp.playme.domain.User;
import com.jsp.playme.dto.AuthDtos.Availability;
import com.jsp.playme.dto.AuthDtos.AuthResponse;
import com.jsp.playme.dto.AuthDtos.LoginRequest;
import com.jsp.playme.dto.AuthDtos.RegisterRequest;
import com.jsp.playme.dto.UserDtos.UserDto;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.mail.MailService;
import com.jsp.playme.repository.PasswordResetTokenRepository;
import com.jsp.playme.repository.RefreshTokenRepository;
import com.jsp.playme.repository.UserRepository;
import com.jsp.playme.security.JwtService;
import com.jsp.playme.security.TokenUtil;

@Service
@Transactional
public class AuthService {

    private static final Duration RESET_TOKEN_TTL = Duration.ofMinutes(30);

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final MailService mail;
    private final PlaymeProperties props;
    /** Compared against when the account does not exist, so response time does not reveal valid logins. */
    private final String dummyHash;

    public AuthService(UserRepository users, RefreshTokenRepository refreshTokens,
            PasswordResetTokenRepository resetTokens, PasswordEncoder encoder, JwtService jwt, MailService mail,
            PlaymeProperties props) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.resetTokens = resetTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.mail = mail;
        this.props = props;
        this.dummyHash = encoder.encode("not-a-real-password");
    }

    public AuthResponse register(RegisterRequest request) {
        String email = Normalizer.email(request.email());
        String mobile = Normalizer.mobile(request.mobile());
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("email_taken", "An account with this email already exists.");
        }
        if (mobile != null && users.existsByMobile(mobile)) {
            throw ApiException.conflict("mobile_taken", "An account with this mobile number already exists.");
        }
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setMobile(mobile);
        user.setGender(request.gender());
        user.setPasswordHash(encoder.encode(request.password()));
        user.setRole(Role.USER);
        user.setEnabled(true);
        user.setMarketingOptIn(request.marketingOptIn());
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict("account_exists", "An account with these details already exists.");
        }
        return issueTokens(user);
    }

    public AuthResponse login(LoginRequest request) {
        String identifier = request.identifier().trim();
        Optional<User> found = identifier.contains("@")
                ? users.findByEmailIgnoreCase(identifier)
                : users.findByMobile(Normalizer.mobile(identifier));
        User user = found.orElse(null);
        boolean passwordOk = encoder.matches(request.password(), user != null ? user.getPasswordHash() : dummyHash);
        if (user == null || !passwordOk) {
            throw ApiException.unauthorized("Email, mobile or password is incorrect.");
        }
        if (!user.isEnabled()) {
            throw ApiException.forbidden("This account has been disabled. Contact support.");
        }
        return issueTokens(user);
    }

    /** Rotates the refresh token: the presented token is revoked and a new pair is issued. */
    public AuthResponse refresh(String refreshToken) {
        RefreshToken stored = refreshTokens.findByTokenHash(TokenUtil.sha256(refreshToken))
                .orElseThrow(() -> ApiException.unauthorized("Your session has expired. Sign in again."));
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.unauthorized("Your session has expired. Sign in again.");
        }
        User user = stored.getUser();
        if (!user.isEnabled()) {
            throw ApiException.unauthorized("Your session has expired. Sign in again.");
        }
        stored.setRevoked(true);
        return issueTokens(user);
    }

    public void logout(String refreshToken) {
        refreshTokens.findByTokenHash(TokenUtil.sha256(refreshToken)).ifPresent(t -> t.setRevoked(true));
    }

    /** Always completes silently so callers cannot discover which emails are registered. */
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(Normalizer.email(email)).filter(User::isEnabled).ifPresent(user -> {
            resetTokens.invalidateAllForUser(user.getId());
            String token = TokenUtil.newToken();
            PasswordResetToken entity = new PasswordResetToken();
            entity.setUser(user);
            entity.setTokenHash(TokenUtil.sha256(token));
            entity.setExpiresAt(Instant.now().plus(RESET_TOKEN_TTL));
            resetTokens.save(entity);
            String link = props.mail().publicBaseUrl() + "/reset-password?token=" + token;
            mail.sendPasswordReset(user.getEmail(), user.getName(), link);
        });
    }

    public void resetPassword(String token, String newPassword) {
        PasswordResetToken stored = resetTokens.findByTokenHash(TokenUtil.sha256(token))
                .orElseThrow(() -> ApiException.badRequest("invalid_token", "This reset link is invalid or has expired."));
        if (stored.isUsed() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("invalid_token", "This reset link is invalid or has expired.");
        }
        User user = stored.getUser();
        user.setPasswordHash(encoder.encode(newPassword));
        stored.setUsed(true);
        refreshTokens.revokeAllForUser(user.getId());
    }

    @Transactional(readOnly = true)
    public Availability availability(String email, String mobile) {
        String e = Normalizer.blankToNull(Normalizer.email(email));
        String m = Normalizer.mobile(mobile);
        return new Availability(e != null && users.existsByEmailIgnoreCase(e), m != null && users.existsByMobile(m));
    }

    private AuthResponse issueTokens(User user) {
        String refresh = TokenUtil.newToken();
        RefreshToken entity = new RefreshToken();
        entity.setUser(user);
        entity.setTokenHash(TokenUtil.sha256(refresh));
        entity.setExpiresAt(Instant.now().plus(props.jwt().refreshTtl()));
        refreshTokens.save(entity);
        return new AuthResponse(jwt.createAccessToken(user), refresh, jwt.accessTtlSeconds(), UserDto.from(user));
    }
}
