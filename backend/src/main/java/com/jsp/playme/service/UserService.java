package com.jsp.playme.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.domain.Role;
import com.jsp.playme.domain.User;
import com.jsp.playme.dto.UserDtos.ChangePasswordRequest;
import com.jsp.playme.dto.UserDtos.UpdateProfileRequest;
import com.jsp.playme.dto.UserDtos.UserDto;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.ArtistFollowRepository;
import com.jsp.playme.repository.FavoriteRepository;
import com.jsp.playme.repository.PasswordResetTokenRepository;
import com.jsp.playme.repository.PlayHistoryRepository;
import com.jsp.playme.repository.PlaylistRepository;
import com.jsp.playme.repository.RefreshTokenRepository;
import com.jsp.playme.repository.UserRepository;

/** Self-service account management for the signed-in user. */
@Service
@Transactional
public class UserService {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final FavoriteRepository favorites;
    private final ArtistFollowRepository follows;
    private final PlayHistoryRepository history;
    private final PlaylistRepository playlists;

    public UserService(UserRepository users, PasswordEncoder encoder, RefreshTokenRepository refreshTokens,
            PasswordResetTokenRepository resetTokens, FavoriteRepository favorites, ArtistFollowRepository follows,
            PlayHistoryRepository history, PlaylistRepository playlists) {
        this.users = users;
        this.encoder = encoder;
        this.refreshTokens = refreshTokens;
        this.resetTokens = resetTokens;
        this.favorites = favorites;
        this.follows = follows;
        this.history = history;
        this.playlists = playlists;
    }

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        return UserDto.from(load(userId));
    }

    public UserDto updateProfile(Long userId, UpdateProfileRequest request) {
        User user = load(userId);
        String mobile = Normalizer.mobile(request.mobile());
        if (mobile != null && users.existsByMobileAndIdNot(mobile, userId)) {
            throw ApiException.conflict("mobile_taken", "Another account already uses this mobile number.");
        }
        user.setName(request.name().trim());
        user.setMobile(mobile);
        user.setGender(request.gender());
        user.setMarketingOptIn(request.marketingOptIn());
        return UserDto.from(user);
    }

    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = load(userId);
        if (!encoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("wrong_password", "Your current password is incorrect.");
        }
        if (encoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("same_password", "Choose a password you haven't used here before.");
        }
        user.setPasswordHash(encoder.encode(request.newPassword()));
        refreshTokens.revokeAllForUser(userId); // sign out other devices
    }

    public void deleteAccount(Long userId, String password) {
        User user = load(userId);
        if (user.getRole() == Role.ADMIN) {
            throw ApiException.forbidden("Administrator accounts cannot be deleted from here.");
        }
        if (!encoder.matches(password, user.getPasswordHash())) {
            throw ApiException.badRequest("wrong_password", "Your password is incorrect.");
        }
        refreshTokens.deleteByUserId(userId);
        resetTokens.deleteByUserId(userId);
        favorites.deleteByUserId(userId);
        follows.deleteByUserId(userId);
        history.deleteByUserId(userId);
        playlists.findByOwnerIdOrderByUpdatedAtDesc(userId).forEach(playlists::delete);
        users.delete(user);
    }

    private User load(Long userId) {
        return users.findById(userId).orElseThrow(() -> ApiException.notFound("Account not found."));
    }
}
